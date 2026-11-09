export const BASE_SCORES = {
  STR: 18,
  DEX: 14,
  CON: 12,
  INT: 8,
  WIS: 10,
  CHA: 14,
};

// Class levels indexed by class id. Total level (used for proficiency bonus
// per 5e multiclass rules) is the sum.
export const CLASS_LEVELS = {
  paladin: 6,
  sorcerer: 3,
};

export const totalLevelFor = (classLevels = CLASS_LEVELS) =>
  Object.values(classLevels).reduce((sum, lvl) => sum + (lvl ?? 0), 0);

// Back-compat: previously `CLASS_LEVEL` was a single number; some places
// still want the Paladin level specifically (e.g., spellbook prepared limit).
export const CLASS_LEVEL = CLASS_LEVELS.paladin;
export const TOTAL_LEVEL = totalLevelFor(CLASS_LEVELS);
export const SPELL_CASTING_ABILITY = "CHA";

export const abilityModifier = (score) => Math.floor((score - 10) / 2);
export const proficiencyBonusFor = (level) => Math.floor((level - 1) / 4) + 2;

const ABILITY_KEYS = Object.keys(BASE_SCORES);

export const computeDerived = (
  baseScores,
  abilityScoreModifiers = {},
  classLevels = CLASS_LEVELS,
) => {
  const effectiveScores = Object.fromEntries(
    ABILITY_KEYS.map((key) => [
      key,
      (baseScores[key] ?? 0) + (abilityScoreModifiers[key] ?? 0),
    ]),
  );
  const modifiers = Object.fromEntries(
    ABILITY_KEYS.map((key) => [key, abilityModifier(effectiveScores[key])]),
  );
  const proficiencyBonus = proficiencyBonusFor(totalLevelFor(classLevels));
  const spellAttack = modifiers[SPELL_CASTING_ABILITY] + proficiencyBonus;
  const spellDc = 8 + modifiers[SPELL_CASTING_ABILITY] + proficiencyBonus;
  const tokenValues = {
    STR: modifiers.STR,
    DEX: modifiers.DEX,
    CON: modifiers.CON,
    INT: modifiers.INT,
    WIS: modifiers.WIS,
    CHA: modifiers.CHA,
    PROF: proficiencyBonus,
    SPELL_ATK: spellAttack,
    SPELL_DC: spellDc,
    STR_ATK: modifiers.STR + proficiencyBonus,
    DEX_ATK: modifiers.DEX + proficiencyBonus,
  };
  return {
    effectiveScores,
    modifiers,
    proficiencyBonus,
    spellAttack,
    spellDc,
    tokenValues,
  };
};

// Back-compat exports computed from default base scores (no condition mods).
// Live values flow through CharacterStatsContext at runtime.
const DEFAULTS = computeDerived(BASE_SCORES);
export const ABILITY_SCORES = BASE_SCORES;
export const MODIFIERS = DEFAULTS.modifiers;
export const PROFICIENCY_BONUS = DEFAULTS.proficiencyBonus;
export const SPELL_ATTACK = DEFAULTS.spellAttack;
export const SPELL_DC = DEFAULTS.spellDc;
export const DEFAULT_TOKEN_VALUES = DEFAULTS.tokenValues;
