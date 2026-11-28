import { useCallback } from "react";
import { GWF_MODES, ROLL_MODES } from "@/lib/combat";
import { formatRoll, rollDice } from "@/lib/dice";
import { defineSlice, readSlice, useSlice, writeSlice } from "./characterStore";
import { IS_BUILT_IN_CHARACTER } from "./slices";

// Combat state shared by the action bar and the Calculator page: how
// rolls are made, and a log of the ones made so far.

const ROLL_LOG_LIMIT = 40;

const DEFAULT_COMBAT_SETTINGS = {
  // Roll in the app as well as copying the Avrae command.
  rollLocally: true,
  // Advantage / disadvantage applied to the next attack rolls.
  rollMode: "normal",
  // Great Weapon Master's −5 to hit / +10 damage is switched on.
  gwm: false,
  // Sariel fights two-handed with the Great Weapon Fighting style; the
  // sheet's cheat sheet has her reroll 1s and 2s.
  greatWeaponFighting: IS_BUILT_IN_CHARACTER ? "reroll" : "off",
  targetAc: 15,
};

export const combatSettingsSlice = defineSlice({
  key: "combatSettings",
  sanitize: (raw) => {
    const source = raw && typeof raw === "object" ? raw : {};
    const targetAc = Math.floor(Number(source.targetAc));
    return {
      rollLocally:
        typeof source.rollLocally === "boolean"
          ? source.rollLocally
          : DEFAULT_COMBAT_SETTINGS.rollLocally,
      rollMode: ROLL_MODES.includes(source.rollMode)
        ? source.rollMode
        : DEFAULT_COMBAT_SETTINGS.rollMode,
      gwm: typeof source.gwm === "boolean" ? source.gwm : false,
      greatWeaponFighting: GWF_MODES.includes(source.greatWeaponFighting)
        ? source.greatWeaponFighting
        : DEFAULT_COMBAT_SETTINGS.greatWeaponFighting,
      targetAc:
        Number.isFinite(targetAc) && targetAc >= 1 && targetAc <= 40
          ? targetAc
          : DEFAULT_COMBAT_SETTINGS.targetAc,
    };
  },
});

const isLogEntry = (entry) =>
  entry &&
  typeof entry === "object" &&
  typeof entry.id === "string" &&
  typeof entry.label === "string" &&
  typeof entry.total === "number";

export const rollLogSlice = defineSlice({
  key: "rollLog",
  sanitize: (raw) =>
    Array.isArray(raw) ? raw.filter(isLogEntry).slice(0, ROLL_LOG_LIMIT) : [],
});

// The natural face of the d20 that counted, for spotting crits and
// fumbles. Null when the roll has no single d20.
const naturalD20 = (result) => {
  const term = result.terms.find(
    (entry) => entry.kind === "dice" && entry.sides === 20 && entry.sign === 1,
  );
  if (!term) return null;
  const kept = term.dice.filter((die) => die.kept);
  return kept.length === 1 ? kept[0].natural : null;
};

let logSequence = 0;

// Rolls `roll` (parsed dice), records it in the log and returns the entry:
// { id, at, label, kind, total, text, command, notes, outcome, natural }
//   outcome — "crit" | "fumble" | null (attack rolls only)
export const performRoll = ({
  label,
  kind = "roll",
  roll,
  command = "",
  notes = [],
  rng,
}) => {
  const result = rollDice(roll, rng ? { rng } : undefined);
  const natural = kind === "attack" ? naturalD20(result) : null;
  logSequence += 1;

  const entry = {
    id: `${Date.now().toString(36)}-${logSequence}`,
    at: Date.now(),
    label,
    kind,
    total: result.total,
    text: formatRoll(result),
    command,
    notes,
    natural,
    outcome: natural === 20 ? "crit" : natural === 1 ? "fumble" : null,
  };

  writeSlice(rollLogSlice, (log) => [entry, ...log].slice(0, ROLL_LOG_LIMIT));
  return entry;
};

export const clearRollLog = () => writeSlice(rollLogSlice, []);

export const useRollLog = () => {
  const [log] = useSlice(rollLogSlice);
  return { log, clearRollLog };
};

export const useCombatSettings = () => {
  const [settings, setSettings] = useSlice(combatSettingsSlice);

  const updateSettings = useCallback(
    (patch) => setSettings((current) => ({ ...current, ...patch })),
    [setSettings],
  );

  return { settings, updateSettings };
};

export const readCombatSettings = () => readSlice(combatSettingsSlice);
