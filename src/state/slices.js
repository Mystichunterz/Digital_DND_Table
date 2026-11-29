import { CHARACTER_ID, DEFAULT_CHARACTER_ID } from "@/api/characterState";
import { SPELL_SLOT_LEVELS } from "@/lib/rules/core";
import { sanitizeSheet } from "@/lib/rules/sheet";
import { BLANK_SHEET, SARIEL_SHEET } from "@/data/character/sheet";
import {
  BLANK_RESOURCE_MAX,
  RESOURCE_KEYS,
  SARIEL_RESOURCE_MAX,
} from "@/data/character/resources";
import {
  attunementSlots as defaultAttunementSlots,
  coinsData as defaultCoinsData,
  languagesData as defaultLanguagesData,
  personaData as defaultPersonaData,
} from "@/data/character/background";
import {
  CONDITIONS,
  PERMANENT_CONDITION_IDS,
  clampConditionLevel,
} from "@/data/conditionsCatalog";
import { sanitizeHitDiceState } from "@/lib/rules/rest";
import { defineSlice } from "./characterStore";

// The slices of the saved character document that more than one part of
// the app reads. Each knows its own default and how to repair whatever
// was saved. Feature-private slices live next to their feature.

// The character the app ships with (Sariel) seeds its slices from the
// data files; characters created later start blank.
export const IS_BUILT_IN_CHARACTER = CHARACTER_ID === DEFAULT_CHARACTER_ID;

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const toInt = (value, fallback = 0) => {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) ? parsed : fallback;
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

// ── sheet ─────────────────────────────────────────────────────────────

export const DEFAULT_SHEET = IS_BUILT_IN_CHARACTER ? SARIEL_SHEET : BLANK_SHEET;

export const sheetSlice = defineSlice({
  key: "sheet",
  sanitize: (raw) => sanitizeSheet(raw, DEFAULT_SHEET),
});

// ── health ────────────────────────────────────────────────────────────

export const DEFAULT_HEALTH = IS_BUILT_IN_CHARACTER
  ? {
      currentHp: 61,
      maxHp: 61,
      tempHp: 0,
      adjustment: 8,
      deathSaves: { successes: 0, failures: 0 },
    }
  : {
      currentHp: 10,
      maxHp: 10,
      tempHp: 0,
      adjustment: 5,
      deathSaves: { successes: 0, failures: 0 },
    };

export const sanitizeHealth = (raw) => {
  const source = isPlainObject(raw) ? raw : DEFAULT_HEALTH;
  const maxHp = Math.max(toInt(source.maxHp, DEFAULT_HEALTH.maxHp), 1);
  const saves = isPlainObject(source.deathSaves) ? source.deathSaves : {};

  return {
    currentHp: clamp(toInt(source.currentHp, maxHp), 0, maxHp),
    maxHp,
    tempHp: Math.max(toInt(source.tempHp), 0),
    adjustment: Math.max(toInt(source.adjustment), 0),
    deathSaves: {
      successes: clamp(toInt(saves.successes), 0, 3),
      failures: clamp(toInt(saves.failures), 0, 3),
    },
  };
};

export const healthSlice = defineSlice({
  key: "health",
  sanitize: sanitizeHealth,
});

// ── resources ─────────────────────────────────────────────────────────

export const DEFAULT_RESOURCE_MAX = IS_BUILT_IN_CHARACTER
  ? SARIEL_RESOURCE_MAX
  : BLANK_RESOURCE_MAX;

export const buildInitialResources = (resourceMax) => ({
  ...Object.fromEntries(RESOURCE_KEYS.map((key) => [key, resourceMax[key]])),
  spellSlots: { ...resourceMax.spellSlots },
});

const sanitizeResourceShape = (raw, fallback) => {
  const source = isPlainObject(raw) ? raw : {};
  const sourceSlots = isPlainObject(source.spellSlots) ? source.spellSlots : {};

  return {
    ...Object.fromEntries(
      RESOURCE_KEYS.map((key) => [
        key,
        Math.max(0, toInt(source[key], fallback[key] ?? 0)),
      ]),
    ),
    spellSlots: Object.fromEntries(
      SPELL_SLOT_LEVELS.map((level) => [
        level,
        Math.max(0, toInt(sourceSlots[level], fallback.spellSlots[level] ?? 0)),
      ]),
    ),
  };
};

export const resourceMaxSlice = defineSlice({
  key: "resourceMax",
  sanitize: (raw) => sanitizeResourceShape(raw, DEFAULT_RESOURCE_MAX),
});

export const resourcesSlice = defineSlice({
  key: "resources",
  sanitize: (raw) =>
    sanitizeResourceShape(raw, buildInitialResources(DEFAULT_RESOURCE_MAX)),
});

// ── conditions ────────────────────────────────────────────────────────

// Saved as [{ id, remainingTurns, level? }], where a missing/null duration
// means "until removed" (Infinity in memory — JSON has no way to write it)
// and `level` is kept only for a stacking condition (Exhaustion).
const DEFAULT_CONDITION_IDS = IS_BUILT_IN_CHARACTER
  ? PERMANENT_CONDITION_IDS
  : [];

export const sanitizeConditions = (raw) => {
  const entries = Array.isArray(raw) ? raw : [];
  const seen = new Set();
  const result = [];

  for (const entry of entries) {
    if (!isPlainObject(entry) || typeof entry.id !== "string") continue;
    if (!CONDITIONS[entry.id] || seen.has(entry.id)) continue;
    seen.add(entry.id);

    const turns = Number(entry.remainingTurns);
    const level = clampConditionLevel(entry.id, entry.level);
    result.push({
      id: entry.id,
      remainingTurns:
        Number.isFinite(turns) && turns > 0
          ? Math.floor(turns)
          : Number.POSITIVE_INFINITY,
      ...(level === undefined ? {} : { level }),
    });
  }

  // Always-on conditions can't be dropped by a bad save.
  for (const id of DEFAULT_CONDITION_IDS) {
    if (!seen.has(id)) {
      result.unshift({ id, remainingTurns: Number.POSITIVE_INFINITY });
    }
  }

  return result;
};

export const conditionsSlice = defineSlice({
  key: "conditions",
  sanitize: sanitizeConditions,
});

// ── hit dice ──────────────────────────────────────────────────────────

// How many of each Hit Die size have been spent: { spent: { 10: 2 } }.
// The pool itself comes from the sheet's classes.
export const hitDiceSlice = defineSlice({
  key: "hitDice",
  sanitize: sanitizeHitDiceState,
});

// ── identity (persona, languages, coins, attunements) ─────────────────

const BLANK_PERSONA = {
  playerName: "",
  alignment: "",
  xp: 0,
  age: "",
  height: "",
  weight: "",
  eyes: "",
  skin: "",
  hair: "",
  distinguishingMark: "",
  faith: "",
};

const DEFAULT_PERSONA = IS_BUILT_IN_CHARACTER
  ? defaultPersonaData
  : BLANK_PERSONA;
const DEFAULT_LANGUAGES = IS_BUILT_IN_CHARACTER
  ? defaultLanguagesData
  : ["Common"];
const DEFAULT_COINS = IS_BUILT_IN_CHARACTER
  ? defaultCoinsData
  : defaultCoinsData.map((coin) => ({ ...coin, value: 0 }));

export const PERSONA_TEXT_KEYS = [
  "playerName",
  "alignment",
  "age",
  "height",
  "weight",
  "eyes",
  "skin",
  "hair",
  "faith",
];

const sanitizePersona = (raw) => {
  const source = isPlainObject(raw) ? raw : {};
  const next = {};
  for (const key of PERSONA_TEXT_KEYS) {
    next[key] =
      typeof source[key] === "string" ? source[key] : DEFAULT_PERSONA[key];
  }
  next.distinguishingMark =
    typeof source.distinguishingMark === "string"
      ? source.distinguishingMark
      : DEFAULT_PERSONA.distinguishingMark;
  next.xp = Math.max(toInt(source.xp ?? DEFAULT_PERSONA.xp), 0);
  return next;
};

const sanitizeLanguages = (raw) =>
  Array.isArray(raw)
    ? raw.filter((value) => typeof value === "string")
    : [...DEFAULT_LANGUAGES];

const sanitizeCoins = (raw) => {
  const byCode = new Map();
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (isPlainObject(entry) && typeof entry.code === "string") {
        byCode.set(entry.code, entry);
      }
    }
  }
  return DEFAULT_COINS.map((coin) => {
    const match = byCode.get(coin.code);
    return {
      ...coin,
      value: match ? Math.max(toInt(match.value), 0) : coin.value,
    };
  });
};

const sanitizeAttunements = (raw) =>
  defaultAttunementSlots.map((slot, index) => {
    const match = Array.isArray(raw) ? raw[index] : null;
    const item =
      isPlainObject(match) &&
      typeof match.item === "string" &&
      match.item.trim() !== ""
        ? match.item
        : null;
    return { id: slot.id, item };
  });

export const sanitizeIdentity = (raw) => {
  const source = isPlainObject(raw) ? raw : {};
  return {
    persona: sanitizePersona(source.persona),
    languages: sanitizeLanguages(source.languages),
    coins: sanitizeCoins(source.coins),
    attunements: sanitizeAttunements(source.attunements),
  };
};

export const identitySlice = defineSlice({
  key: "identity",
  sanitize: sanitizeIdentity,
});

// Saved under "background" for historical reasons; it only holds the
// Inspiration toggle.
export const inspirationSlice = defineSlice({
  key: "background",
  sanitize: (raw) => ({
    inspiration: Boolean(isPlainObject(raw) && raw.inspiration),
  }),
});
