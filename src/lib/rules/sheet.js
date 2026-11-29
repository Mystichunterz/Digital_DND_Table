import {
  ABILITY_KEYS,
  MAX_CHARACTER_LEVEL,
  SPELL_SLOT_LEVELS,
  abilityModifier,
  carryingCapacity,
  clampScore,
  emptySpellSlots,
  pactSlotsForLevel,
  proficiencyBonusForLevel,
  spellSlotsForCasterLevel,
} from "./core";
import {
  layOnHandsPoolForLevel,
  resolveClass,
  sorceryPointsForLevel,
} from "./classes";
import { FIGHTING_STYLE_IDS } from "./fightingStyles";
import { METAMAGIC_IDS } from "./metamagic";
import { SKILLS, SKILL_NAMES } from "./skills";

// The character sheet is the one place a character's permanent numbers
// live: classes and levels, ability scores, proficiencies, armour class.
// Everything else on screen — modifiers, saves, skills, spell DC, the
// calculator's tokens — is derived from it by `deriveCharacter`.

export const SHEET_VERSION = 1;

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const cleanString = (value, fallback = "", maxLength = 200) =>
  typeof value === "string" ? value.slice(0, maxLength) : fallback;

const clampInt = (value, min, max, fallback) => {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, parsed));
};

const cleanStringList = (value, fallback, { allowed, maxItems = 60 } = {}) => {
  if (!Array.isArray(value)) {
    return [...fallback];
  }
  const seen = new Set();
  const result = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim().slice(0, 80);
    if (!trimmed || seen.has(trimmed)) continue;
    if (allowed && !allowed.includes(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
    if (result.length >= maxItems) break;
  }
  return result;
};

const sanitizeClasses = (raw, fallback) => {
  if (!Array.isArray(raw)) {
    return fallback.map((entry) => ({ ...entry }));
  }

  const seen = new Set();
  const result = [];

  for (const entry of raw) {
    if (!isPlainObject(entry)) continue;
    const id = cleanString(entry.id).trim().toLowerCase();
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const next = {
      id,
      level: clampInt(entry.level, 1, MAX_CHARACTER_LEVEL, 1),
      subclass: cleanString(entry.subclass).trim(),
    };
    // Homebrew classes carry their own basics, since the catalog can't.
    if (typeof entry.name === "string" && entry.name.trim()) {
      next.name = entry.name.trim().slice(0, 60);
    }
    if (Number.isFinite(Number(entry.hitDie)) && Number(entry.hitDie) > 0) {
      next.hitDie = clampInt(entry.hitDie, 4, 20, 8);
    }
    if (["none", "full", "half", "third", "pact"].includes(entry.caster)) {
      next.caster = entry.caster;
    }
    if (ABILITY_KEYS.includes(entry.castingAbility)) {
      next.castingAbility = entry.castingAbility;
    }
    result.push(next);
  }

  return result.length > 0 ? result : fallback.map((entry) => ({ ...entry }));
};

const sanitizeScores = (raw, fallback) => {
  const source = isPlainObject(raw) ? raw : {};
  return Object.fromEntries(
    ABILITY_KEYS.map((key) => [
      key,
      clampScore(source[key]) ?? fallback[key] ?? 10,
    ]),
  );
};

const sanitizeAbilityNotes = (raw, fallback) => {
  const source = isPlainObject(raw) ? raw : fallback;
  const result = {};
  for (const key of ABILITY_KEYS) {
    if (Array.isArray(source?.[key])) {
      const notes = cleanStringList(source[key], [], { maxItems: 8 });
      if (notes.length > 0) {
        result[key] = notes;
      }
    }
  }
  return result;
};

const sanitizeProficiencies = (raw, fallback) => {
  const source = isPlainObject(raw) ? raw : {};
  return {
    armour: cleanStringList(source.armour, fallback.armour ?? []),
    weapons: cleanStringList(source.weapons, fallback.weapons ?? []),
    tools: cleanStringList(source.tools, fallback.tools ?? []),
  };
};

const sanitizeLevelHistory = (raw) => {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(isPlainObject).slice(-MAX_CHARACTER_LEVEL);
};

// Turns whatever was saved (nothing, a partial sheet, an older shape) into
// a complete, valid sheet, filling gaps from `fallback`.
export const sanitizeSheet = (raw, fallback) => {
  const source = isPlainObject(raw) ? raw : {};
  const override = source.proficiencyBonusOverride;

  return {
    version: SHEET_VERSION,
    name: cleanString(source.name, fallback.name, 80) || fallback.name,
    race: cleanString(source.race, fallback.race, 80),
    raceDescription: cleanString(
      source.raceDescription,
      fallback.raceDescription ?? "",
      600,
    ),
    background: cleanString(source.background, fallback.background, 80),
    classes: sanitizeClasses(source.classes, fallback.classes),
    abilityScores: sanitizeScores(source.abilityScores, fallback.abilityScores),
    abilityNotes: sanitizeAbilityNotes(
      source.abilityNotes,
      fallback.abilityNotes ?? {},
    ),
    primaryAbility: ABILITY_KEYS.includes(source.primaryAbility)
      ? source.primaryAbility
      : fallback.primaryAbility,
    saveProficiencies: cleanStringList(
      source.saveProficiencies,
      fallback.saveProficiencies,
      { allowed: ABILITY_KEYS },
    ),
    skillProficiencies: cleanStringList(
      source.skillProficiencies,
      fallback.skillProficiencies,
      { allowed: SKILL_NAMES },
    ),
    skillExpertise: cleanStringList(
      source.skillExpertise,
      fallback.skillExpertise ?? [],
      { allowed: SKILL_NAMES },
    ),
    // null = follow the rules for the character's total level.
    proficiencyBonusOverride:
      override === null
        ? null
        : override === undefined
          ? (fallback.proficiencyBonusOverride ?? null)
          : clampInt(override, 0, 10, null),
    armorClass: clampInt(source.armorClass, 0, 40, fallback.armorClass),
    speed: clampInt(source.speed, 0, 300, fallback.speed),
    initiativeBonus: clampInt(
      source.initiativeBonus,
      -20,
      20,
      fallback.initiativeBonus ?? 0,
    ),
    darkvision: clampInt(source.darkvision, 0, 600, fallback.darkvision ?? 0),
    creatureType: cleanString(
      source.creatureType,
      fallback.creatureType ?? "Humanoid",
      40,
    ),
    size: cleanString(source.size, fallback.size ?? "Medium", 40),
    proficiencies: sanitizeProficiencies(
      source.proficiencies,
      fallback.proficiencies ?? {},
    ),
    feats: cleanStringList(source.feats, fallback.feats ?? []),
    // Choices made on the way up: ids from the rules catalogs.
    fightingStyles: cleanStringList(
      source.fightingStyles,
      fallback.fightingStyles ?? [],
      { allowed: FIGHTING_STYLE_IDS },
    ),
    metamagic: cleanStringList(source.metamagic, fallback.metamagic ?? [], {
      allowed: METAMAGIC_IDS,
    }),
    tags: cleanStringList(source.tags, fallback.tags ?? []),
    levelHistory: sanitizeLevelHistory(source.levelHistory),
  };
};

// ── derivation ────────────────────────────────────────────────────────

export const totalLevelOf = (classes) =>
  classes.reduce((total, entry) => total + (entry.level || 0), 0);

export const canLevelUp = (sheet) =>
  totalLevelOf(sheet.classes) < MAX_CHARACTER_LEVEL;

export const classLevelMap = (classes) =>
  Object.fromEntries(classes.map((entry) => [entry.id, entry.level]));

// Class entries enriched with catalog data (display name, hit die, caster
// type), in sheet order.
export const describeClasses = (classes) =>
  classes.map((entry) => {
    const definition = resolveClass(entry);
    return {
      ...entry,
      name: definition.name,
      hitDie: definition.hitDie,
      caster: definition.caster,
      castingAbility: definition.castingAbility ?? null,
      subclassLabel: definition.subclassLabel,
      preparesSpells: Boolean(definition.preparesSpells),
    };
  });

const SLOT_CASTERS = ["full", "half", "third"];

const ownCasterLevel = (caster, level) => {
  if (caster === "full") return level;
  if (caster === "half") return level < 2 ? 0 : Math.ceil(level / 2);
  if (caster === "third") return level < 3 ? 0 : Math.ceil(level / 3);
  return 0;
};

const multiclassCasterLevel = (caster, level) => {
  if (caster === "full") return level;
  if (caster === "half") return Math.floor(level / 2);
  if (caster === "third") return Math.floor(level / 3);
  return 0;
};

// Spell slots by the book for a set of classes: a single spellcasting
// class uses its own table, several use the multiclass table. Warlock pact
// slots are added on top.
export const spellSlotsForClasses = (classes) => {
  const described = describeClasses(classes);
  const slotCasters = described.filter((entry) =>
    SLOT_CASTERS.includes(entry.caster),
  );

  let casterLevel = 0;
  if (slotCasters.length === 1) {
    casterLevel = ownCasterLevel(slotCasters[0].caster, slotCasters[0].level);
  } else {
    casterLevel = slotCasters.reduce(
      (total, entry) =>
        total + multiclassCasterLevel(entry.caster, entry.level),
      0,
    );
  }

  const slots = spellSlotsForCasterLevel(casterLevel);

  for (const entry of described) {
    if (entry.caster === "pact") {
      const pact = pactSlotsForLevel(entry.level);
      for (const level of SPELL_SLOT_LEVELS) {
        slots[level] += pact[level];
      }
    }
  }

  return { casterLevel, slots };
};

// Resource maximums the rules give this sheet. The app's actual maximums
// are user-editable and may differ (house rules, boons, curses); level-up
// applies the *difference* between two of these, so those tweaks survive.
export const ruleResourcesForSheet = (sheet) => {
  const levels = classLevelMap(sheet.classes);
  const paladinLevel = levels.paladin ?? 0;
  const sorcererLevel = levels.sorcerer ?? 0;
  const charismaModifier = abilityModifier(sheet.abilityScores.CHA);
  const { slots } = spellSlotsForClasses(sheet.classes);

  return {
    layOnHands: layOnHandsPoolForLevel(paladinLevel),
    sorceryPoints: sorceryPointsForLevel(sorcererLevel),
    spellSlots: slots,
    preparedLimits: {
      paladin:
        paladinLevel >= 2
          ? Math.max(1, charismaModifier + Math.floor(paladinLevel / 2))
          : 0,
    },
  };
};

export const deriveCharacter = (sheet, { abilityScoreModifiers = {} } = {}) => {
  const classes = describeClasses(sheet.classes);
  const totalLevel = totalLevelOf(classes);
  const rulesProficiencyBonus = proficiencyBonusForLevel(totalLevel);
  const proficiencyBonus =
    sheet.proficiencyBonusOverride ?? rulesProficiencyBonus;

  const effectiveScores = Object.fromEntries(
    ABILITY_KEYS.map((key) => [
      key,
      (sheet.abilityScores[key] ?? 10) + (abilityScoreModifiers[key] ?? 0),
    ]),
  );
  const modifiers = Object.fromEntries(
    ABILITY_KEYS.map((key) => [key, abilityModifier(effectiveScores[key])]),
  );

  const saves = Object.fromEntries(
    ABILITY_KEYS.map((key) => {
      const proficient = sheet.saveProficiencies.includes(key);
      return [
        key,
        {
          proficient,
          bonus: modifiers[key] + (proficient ? proficiencyBonus : 0),
        },
      ];
    }),
  );

  const skills = Object.fromEntries(
    SKILLS.map(({ name, ability }) => {
      const expertise = sheet.skillExpertise.includes(name);
      const proficient = expertise || sheet.skillProficiencies.includes(name);
      const multiplier = expertise ? 2 : proficient ? 1 : 0;
      return [
        name,
        {
          ability,
          proficient,
          expertise,
          bonus: modifiers[ability] + proficiencyBonus * multiplier,
        },
      ];
    }),
  );

  const spellcasting = classes
    .filter((entry) => entry.castingAbility)
    .map((entry) => {
      const modifier = modifiers[entry.castingAbility];
      return {
        classId: entry.id,
        className: entry.name,
        ability: entry.castingAbility,
        modifier,
        saveDc: 8 + proficiencyBonus + modifier,
        attackBonus: proficiencyBonus + modifier,
      };
    });

  // Tokens need a spell attack even for a non-caster; Charisma is the
  // harmless stand-in.
  const primaryCasting = spellcasting[0] ?? {
    ability: null,
    modifier: modifiers.CHA,
    saveDc: 8 + proficiencyBonus + modifiers.CHA,
    attackBonus: proficiencyBonus + modifiers.CHA,
  };

  const { casterLevel, slots: ruleSpellSlots } = spellSlotsForClasses(classes);

  const hitDice = classes.map((entry) => ({
    classId: entry.id,
    die: entry.hitDie,
    count: entry.level,
  }));

  const tokenValues = {
    STR: modifiers.STR,
    DEX: modifiers.DEX,
    CON: modifiers.CON,
    INT: modifiers.INT,
    WIS: modifiers.WIS,
    CHA: modifiers.CHA,
    PROF: proficiencyBonus,
    SPELL_ATK: primaryCasting.attackBonus,
    SPELL_DC: primaryCasting.saveDc,
    LEVEL: totalLevel,
  };

  return {
    classes,
    totalLevel,
    proficiencyBonus,
    rulesProficiencyBonus,
    effectiveScores,
    modifiers,
    saves,
    skills,
    passivePerception: 10 + skills.Perception.bonus,
    initiative: modifiers.DEX + sheet.initiativeBonus,
    spellcasting,
    spellcastingAbility: primaryCasting.ability,
    spellAttack: primaryCasting.attackBonus,
    spellDc: primaryCasting.saveDc,
    casterLevel,
    ruleSpellSlots,
    hitDice,
    carryingCapacity: carryingCapacity(effectiveScores.STR),
    tokenValues,
  };
};

export const emptyRuleResources = () => ({
  layOnHands: 0,
  sorceryPoints: 0,
  spellSlots: emptySpellSlots(),
  preparedLimits: { paladin: 0 },
});
