import { useCallback, useMemo } from "react";
import companionsData from "@/data/character/companions";
import { defineSlice, useSlice, writeSlice } from "./characterStore";
import { IS_BUILT_IN_CHARACTER } from "./slices";
import { applyDamageToHealth, applyHealingToHealth } from "./useHealth";

// Companions: what the data file says they are, plus what changes during
// play — hit points, which once-a-rest traits are spent, and the details
// of any companion the player has filled in themselves. Saved as
//   { [companionId]: { hp, usedTraits, custom? } }

const BUILT_IN_COMPANIONS = IS_BUILT_IN_CHARACTER ? companionsData : [];

// A character created later gets two empty slots to fill.
const EMPTY_SLOTS = [
  { id: "companion-1", name: "Companion", isEmpty: true },
  { id: "companion-2", name: "Companion", isEmpty: true },
];

const DEFINITIONS =
  BUILT_IN_COMPANIONS.length > 0 ? BUILT_IN_COMPANIONS : EMPTY_SLOTS;

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const toInt = (value, fallback) => {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) ? parsed : fallback;
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const text = (value, maxLength, fallback = "") =>
  typeof value === "string" ? value.slice(0, maxLength) : fallback;

const sanitizeHp = (raw, fallbackMax) => {
  const source = isPlainObject(raw) ? raw : {};
  const maxHp = Math.max(1, toInt(source.maxHp, fallbackMax));
  return {
    currentHp: clamp(toInt(source.currentHp, maxHp), 0, maxHp),
    maxHp,
    tempHp: Math.max(0, toInt(source.tempHp, 0)),
    // Same shape as the character's health so the same maths applies;
    // companions don't track death saves.
    deathSaves: { successes: 0, failures: 0 },
  };
};

const sanitizeCustom = (raw) => {
  if (!isPlainObject(raw)) return null;
  const name = text(raw.name, 60).trim();
  if (!name) return null;
  return {
    name,
    kind: text(raw.kind, 60),
    ac: clamp(toInt(raw.ac, 10), 0, 40),
    speed: clamp(toInt(raw.speed, 30), 0, 300),
    notes: text(raw.notes, 1200),
  };
};

export const sanitizeCompanions = (raw) => {
  const source = isPlainObject(raw) ? raw : {};
  const result = {};

  for (const definition of DEFINITIONS) {
    const saved = isPlainObject(source[definition.id])
      ? source[definition.id]
      : {};
    const custom = definition.isEmpty ? sanitizeCustom(saved.custom) : null;
    const fallbackMax = definition.hp?.max ?? 10;

    result[definition.id] = {
      hp: sanitizeHp(saved.hp, fallbackMax),
      usedTraits: Array.isArray(saved.usedTraits)
        ? saved.usedTraits.filter((name) => typeof name === "string")
        : [],
      custom,
    };
  }

  return result;
};

export const companionsSlice = defineSlice({
  key: "companions",
  sanitize: sanitizeCompanions,
});

// A long rest: everyone back to full, once-a-rest traits ready again.
export const restCompanions = () =>
  writeSlice(companionsSlice, (state) =>
    Object.fromEntries(
      Object.entries(state).map(([id, companion]) => [
        id,
        {
          ...companion,
          hp: { ...companion.hp, currentHp: companion.hp.maxHp, tempHp: 0 },
          usedTraits: [],
        },
      ]),
    ),
  );

const RECHARGE_PATTERN = /recharges after a (long|short) rest/i;

export const useCompanions = () => {
  const [state, setState] = useSlice(companionsSlice);

  const companions = useMemo(
    () =>
      DEFINITIONS.map((definition) => {
        const saved = state[definition.id];
        const custom = saved.custom;
        return {
          ...definition,
          ...(custom
            ? {
                name: custom.name,
                kind: custom.kind,
                ac: custom.ac,
                speed: custom.speed,
                notes: custom.notes,
                isEmpty: false,
                isCustom: true,
              }
            : {}),
          health: saved.hp,
          traits: (definition.traits ?? []).map((trait) => ({
            ...trait,
            recharges: RECHARGE_PATTERN.test(trait.text ?? ""),
            isUsed: saved.usedTraits.includes(trait.name),
          })),
        };
      }),
    [state],
  );

  const update = useCallback(
    (id, updater) =>
      setState((current) =>
        current[id] ? { ...current, [id]: updater(current[id]) } : current,
      ),
    [setState],
  );

  const damage = useCallback(
    (id, amount) =>
      update(id, (companion) => ({
        ...companion,
        hp: applyDamageToHealth(companion.hp, amount),
      })),
    [update],
  );

  const heal = useCallback(
    (id, amount) =>
      update(id, (companion) => ({
        ...companion,
        hp: applyHealingToHealth(companion.hp, amount),
      })),
    [update],
  );

  const setHealthField = useCallback(
    (id, field, value) =>
      update(id, (companion) => {
        const hp = { ...companion.hp };
        if (field === "maxHp") {
          hp.maxHp = Math.max(1, value);
          hp.currentHp = Math.min(hp.currentHp, hp.maxHp);
        } else if (field === "currentHp") {
          hp.currentHp = clamp(value, 0, hp.maxHp);
        } else if (field === "tempHp") {
          hp.tempHp = Math.max(0, value);
        }
        return { ...companion, hp };
      }),
    [update],
  );

  const toggleTrait = useCallback(
    (id, traitName) =>
      update(id, (companion) => ({
        ...companion,
        usedTraits: companion.usedTraits.includes(traitName)
          ? companion.usedTraits.filter((name) => name !== traitName)
          : [...companion.usedTraits, traitName],
      })),
    [update],
  );

  // Fills (or edits) an empty slot. `draft.maxHp` sets the hit points.
  const saveCustom = useCallback(
    (id, draft) =>
      update(id, (companion) => {
        const custom = sanitizeCustom(draft);
        if (!custom) return companion;
        const maxHp = Math.max(1, toInt(draft.maxHp, companion.hp.maxHp));
        return {
          ...companion,
          custom,
          hp: {
            ...companion.hp,
            maxHp,
            currentHp: companion.custom
              ? Math.min(companion.hp.currentHp, maxHp)
              : maxHp,
          },
        };
      }),
    [update],
  );

  const clearCustom = useCallback(
    (id) =>
      update(id, (companion) => ({
        ...companion,
        custom: null,
        usedTraits: [],
        hp: sanitizeHp(null, 10),
      })),
    [update],
  );

  return {
    companions,
    damage,
    heal,
    setHealthField,
    toggleTrait,
    saveCustom,
    clearCustom,
  };
};
