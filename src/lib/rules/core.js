// Core 5e arithmetic shared by the sheet, the level-up flow and the combat
// tools. Pure functions and tables only — no React, no assets.

export const ABILITY_KEYS = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];

export const ABILITY_NAMES = {
  STR: "Strength",
  DEX: "Dexterity",
  CON: "Constitution",
  INT: "Intelligence",
  WIS: "Wisdom",
  CHA: "Charisma",
};

export const ABILITY_KEY_BY_NAME = Object.fromEntries(
  Object.entries(ABILITY_NAMES).map(([key, name]) => [name, key]),
);

export const SCORE_MIN = 1;
export const SCORE_MAX = 30;
// Ability Score Improvements cannot raise a score above this.
export const ASI_SCORE_CAP = 20;
export const MAX_CHARACTER_LEVEL = 20;

export const abilityModifier = (score) =>
  Math.floor(((Number(score) || 0) - 10) / 2);

export const formatBonus = (value) => (value >= 0 ? `+${value}` : `${value}`);

export const clampScore = (value) => {
  const next = Math.floor(Number(value));
  if (!Number.isFinite(next)) {
    return null;
  }
  return Math.max(SCORE_MIN, Math.min(SCORE_MAX, next));
};

export const proficiencyBonusForLevel = (totalLevel) => {
  const level = Math.max(1, Math.min(MAX_CHARACTER_LEVEL, totalLevel || 1));
  return Math.floor((level - 1) / 4) + 2;
};

// Experience needed to *reach* each level (index 0 = level 1).
export const XP_THRESHOLDS = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000,
  120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];

export const xpForLevel = (level) =>
  XP_THRESHOLDS[Math.max(1, Math.min(MAX_CHARACTER_LEVEL, level)) - 1];

export const levelForXp = (xp) => {
  let level = 1;
  for (let index = 0; index < XP_THRESHOLDS.length; index += 1) {
    if (xp >= XP_THRESHOLDS[index]) {
      level = index + 1;
    }
  }
  return level;
};

// Spell slots by caster level (index 0 = caster level 1). Each row lists
// the slots for spell levels 1..9.
const SPELL_SLOT_TABLE = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

export const SPELL_SLOT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const emptySpellSlots = () =>
  Object.fromEntries(SPELL_SLOT_LEVELS.map((level) => [level, 0]));

// { 1: n, 2: n, … 9: n } for a combined caster level.
export const spellSlotsForCasterLevel = (casterLevel) => {
  const slots = emptySpellSlots();
  const level = Math.max(0, Math.min(MAX_CHARACTER_LEVEL, casterLevel || 0));
  if (level === 0) {
    return slots;
  }
  SPELL_SLOT_TABLE[level - 1].forEach((count, index) => {
    slots[index + 1] = count;
  });
  return slots;
};

// Warlock pact magic: [slot count, slot level] by warlock level.
const PACT_MAGIC_TABLE = [
  [1, 1],
  [2, 1],
  [2, 2],
  [2, 2],
  [2, 3],
  [2, 3],
  [2, 4],
  [2, 4],
  [2, 5],
  [2, 5],
  [3, 5],
  [3, 5],
  [3, 5],
  [3, 5],
  [3, 5],
  [3, 5],
  [4, 5],
  [4, 5],
  [4, 5],
  [4, 5],
];

export const pactSlotsForLevel = (warlockLevel) => {
  const slots = emptySpellSlots();
  const level = Math.max(0, Math.min(MAX_CHARACTER_LEVEL, warlockLevel || 0));
  if (level === 0) {
    return slots;
  }
  const [count, slotLevel] = PACT_MAGIC_TABLE[level - 1];
  slots[slotLevel] = count;
  return slots;
};

// Hit points gained on a level when taking the fixed value the PHB offers
// instead of rolling: half the die plus one (d10 → 6).
export const averageHitDieRoll = (hitDie) => Math.floor(hitDie / 2) + 1;

export const carryingCapacity = (strengthScore) =>
  (Number(strengthScore) || 0) * 15;
