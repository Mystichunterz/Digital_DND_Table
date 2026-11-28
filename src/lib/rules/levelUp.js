import {
  ABILITY_KEYS,
  ASI_SCORE_CAP,
  MAX_CHARACTER_LEVEL,
  SPELL_SLOT_LEVELS,
  abilityModifier,
  averageHitDieRoll,
  proficiencyBonusForLevel,
} from "./core";
import {
  CLASS_CATALOG,
  CLASS_IDS,
  featuresForClassLevel,
  isAsiLevel,
  resolveClass,
} from "./classes";
import { ruleResourcesForSheet, totalLevelOf } from "./sheet";

// Level-up as pure data: `planLevelUp` takes a sheet and the player's
// choices and returns the next sheet plus everything else that has to
// change (hit points, resource maximums, prepared-spell limits). Nothing
// here touches state; the React side applies the plan.

export const canLevelUp = (sheet) =>
  totalLevelOf(sheet.classes) < MAX_CHARACTER_LEVEL;

// The classes a level can go into: the character's own first, then every
// other class in the catalog as a multiclass option.
export const levelUpClassOptions = (sheet) => {
  const owned = sheet.classes.map((entry) => {
    const definition = resolveClass(entry);
    return {
      id: entry.id,
      name: definition.name,
      currentLevel: entry.level,
      nextLevel: entry.level + 1,
      subclass: entry.subclass,
      isNew: false,
    };
  });

  const ownedIds = new Set(owned.map((option) => option.id));
  const others = CLASS_IDS.filter((id) => !ownedIds.has(id)).map((id) => ({
    id,
    name: CLASS_CATALOG[id].name,
    currentLevel: 0,
    nextLevel: 1,
    subclass: "",
    isNew: true,
  }));

  return [...owned, ...others];
};

// Hit points gained from one level: the die result (or the fixed average)
// plus the Constitution modifier, never less than 1.
export const hitPointGain = ({
  hitDie,
  constitutionModifier,
  method,
  roll,
}) => {
  const base =
    method === "average"
      ? averageHitDieRoll(hitDie)
      : Math.max(1, Math.min(hitDie, Math.floor(Number(roll) || 1)));
  return Math.max(1, base + constitutionModifier);
};

// An Ability Score Improvement is two points: +2 to one score or +1 to
// two, and no score may pass 20. Returns null when valid, else a message.
export const validateAsi = (scores, increases) => {
  const entries = Object.entries(increases ?? {}).filter(
    ([, amount]) => amount !== 0,
  );
  const total = entries.reduce((sum, [, amount]) => sum + amount, 0);

  if (entries.some(([key]) => !ABILITY_KEYS.includes(key))) {
    return "Unknown ability.";
  }
  if (entries.some(([, amount]) => amount < 0 || amount > 2)) {
    return "Each score can go up by 1 or 2.";
  }
  if (total !== 2) {
    return total < 2
      ? `Assign ${2 - total} more point${2 - total === 1 ? "" : "s"}.`
      : "Only two points to assign.";
  }
  const capped = entries.find(
    ([key, amount]) => (scores[key] ?? 0) + amount > ASI_SCORE_CAP,
  );
  if (capped) {
    return `${capped[0]} can't go above ${ASI_SCORE_CAP}.`;
  }
  return null;
};

const diffResources = (before, after) => {
  const spellSlots = {};
  for (const level of SPELL_SLOT_LEVELS) {
    const change = after.spellSlots[level] - before.spellSlots[level];
    if (change !== 0) {
      spellSlots[level] = change;
    }
  }

  const delta = { spellSlots };
  for (const key of ["layOnHands", "sorceryPoints"]) {
    if (after[key] !== before[key]) {
      delta[key] = after[key] - before[key];
    }
  }

  const preparedLimits = {};
  for (const classId of Object.keys(after.preparedLimits)) {
    const change =
      after.preparedLimits[classId] - (before.preparedLimits[classId] ?? 0);
    if (change !== 0) {
      preparedLimits[classId] = change;
    }
  }

  return { resourceDelta: delta, preparedLimitDelta: preparedLimits };
};

export const negateDelta = (delta) => {
  const result = {};
  for (const [key, value] of Object.entries(delta ?? {})) {
    result[key] =
      value && typeof value === "object" ? negateDelta(value) : -value;
  }
  return result;
};

export const isEmptyDelta = (delta) =>
  Object.values(delta ?? {}).every((value) =>
    value && typeof value === "object" ? isEmptyDelta(value) : value === 0,
  );

// choice: {
//   classId,
//   subclass?            — taken into account when the class has none yet
//   hpMethod, hpRoll?    — "average" | "roll" | "manual"; hpRoll is the die
//                          face for roll/manual
//   asi?                 — { STR: 1, CON: 1 } on an ASI level
//   feat?                — feat name taken instead of the ASI
//   useRulesProficiency? — drop a proficiency-bonus override
// }
//
// options.lenient plans around an unfinished Ability Score Improvement
// instead of failing, so a dialog can preview everything else while the
// player is still choosing; `asiProblem` on the result says what is
// missing. A lenient plan must not be applied while asiProblem is set.
export const planLevelUp = (
  sheet,
  choice,
  { now = new Date(), lenient = false } = {},
) => {
  if (!canLevelUp(sheet)) {
    return { error: "Already at the maximum level." };
  }

  const existing = sheet.classes.find((entry) => entry.id === choice.classId);
  const definition = resolveClass(existing ?? { id: choice.classId });

  if (!existing && !CLASS_CATALOG[choice.classId]) {
    return { error: "Unknown class." };
  }

  const newClassLevel = (existing?.level ?? 0) + 1;
  const asiLevel = isAsiLevel(definition.id, newClassLevel);
  const feat = asiLevel ? (choice.feat ?? "").trim() : "";
  const asi = asiLevel && !feat ? (choice.asi ?? {}) : null;

  const asiProblem =
    asiLevel && !feat ? validateAsi(sheet.abilityScores, asi) : null;
  if (asiProblem && !lenient) {
    return { error: asiProblem };
  }

  const subclassChosen =
    !existing?.subclass && (choice.subclass ?? "").trim()
      ? choice.subclass.trim()
      : null;

  const nextClasses = existing
    ? sheet.classes.map((entry) =>
        entry.id === existing.id
          ? {
              ...entry,
              level: newClassLevel,
              subclass: subclassChosen ?? entry.subclass,
            }
          : entry,
      )
    : [
        ...sheet.classes,
        { id: definition.id, level: 1, subclass: subclassChosen ?? "" },
      ];

  const nextScores = { ...sheet.abilityScores };
  const appliedAsi = {};
  if (asi) {
    for (const [key, amount] of Object.entries(asi)) {
      if (ABILITY_KEYS.includes(key) && amount > 0) {
        nextScores[key] = Math.min(ASI_SCORE_CAP, nextScores[key] + amount);
        appliedAsi[key] = amount;
      }
    }
  }

  const previousTotalLevel = totalLevelOf(sheet.classes);
  const totalLevel = previousTotalLevel + 1;

  // Hit points: this level's die, plus one per level already gained for
  // every point the Constitution modifier just went up.
  const previousConModifier = abilityModifier(sheet.abilityScores.CON);
  const constitutionModifier = abilityModifier(nextScores.CON);
  const hpFromLevel = hitPointGain({
    hitDie: definition.hitDie,
    constitutionModifier,
    method: choice.hpMethod ?? "average",
    roll: choice.hpRoll,
  });
  const hpRetroactive =
    (constitutionModifier - previousConModifier) * previousTotalLevel;
  const hpGain = hpFromLevel + hpRetroactive;

  const clearsOverride =
    Boolean(choice.useRulesProficiency) &&
    sheet.proficiencyBonusOverride !== null;

  const entry = {
    at: now.toISOString(),
    classId: definition.id,
    classLevel: newClassLevel,
    totalLevel,
    addedClass: !existing,
    subclassChosen,
    hpGain,
    hpMethod: choice.hpMethod ?? "average",
    asi: Object.keys(appliedAsi).length > 0 ? appliedAsi : null,
    feat: feat || null,
    clearedProficiencyOverride: clearsOverride
      ? sheet.proficiencyBonusOverride
      : null,
  };

  const nextSheetBase = {
    ...sheet,
    classes: nextClasses,
    abilityScores: nextScores,
    feats: feat ? [...sheet.feats, feat] : sheet.feats,
    proficiencyBonusOverride: clearsOverride
      ? null
      : sheet.proficiencyBonusOverride,
  };

  const { resourceDelta, preparedLimitDelta } = diffResources(
    ruleResourcesForSheet(sheet),
    ruleResourcesForSheet(nextSheetBase),
  );
  entry.resourceDelta = resourceDelta;
  entry.preparedLimitDelta = preparedLimitDelta;

  const classEntry = nextClasses.find((item) => item.id === definition.id);
  const rulesBefore = proficiencyBonusForLevel(previousTotalLevel);
  const rulesAfter = proficiencyBonusForLevel(totalLevel);

  return {
    sheet: {
      ...nextSheetBase,
      levelHistory: [...sheet.levelHistory, entry],
    },
    entry,
    hpGain,
    resourceDelta,
    preparedLimitDelta,
    features: featuresForClassLevel(classEntry, newClassLevel),
    className: definition.name,
    classLevel: newClassLevel,
    totalLevel,
    isAsiLevel: asiLevel,
    asiProblem,
    proficiency: {
      before: sheet.proficiencyBonusOverride ?? rulesBefore,
      after: nextSheetBase.proficiencyBonusOverride ?? rulesAfter,
      rulesAfter,
      overridden: nextSheetBase.proficiencyBonusOverride !== null,
    },
  };
};

// Reverses the most recent recorded level-up. Returns the previous sheet
// and the entry that was undone (its hpGain / deltas tell the caller what
// to take back), or null when there is nothing to undo.
export const planUndoLevelUp = (sheet) => {
  const entry = sheet.levelHistory[sheet.levelHistory.length - 1];
  if (!entry) {
    return null;
  }

  const target = sheet.classes.find((item) => item.id === entry.classId);
  if (!target || target.level !== entry.classLevel) {
    // The sheet was edited by hand since; undoing would guess.
    return { error: "The sheet no longer matches this level-up." };
  }

  const classes =
    entry.addedClass || target.level <= 1
      ? sheet.classes.filter((item) => item.id !== entry.classId)
      : sheet.classes.map((item) =>
          item.id === entry.classId
            ? {
                ...item,
                level: item.level - 1,
                subclass: entry.subclassChosen ? "" : item.subclass,
              }
            : item,
        );

  if (classes.length === 0) {
    return { error: "A character needs at least one class level." };
  }

  const abilityScores = { ...sheet.abilityScores };
  for (const [key, amount] of Object.entries(entry.asi ?? {})) {
    abilityScores[key] -= amount;
  }

  let feats = sheet.feats;
  if (entry.feat) {
    const index = feats.lastIndexOf(entry.feat);
    if (index !== -1) {
      feats = feats.filter((_, i) => i !== index);
    }
  }

  return {
    sheet: {
      ...sheet,
      classes,
      abilityScores,
      feats,
      proficiencyBonusOverride:
        entry.clearedProficiencyOverride ?? sheet.proficiencyBonusOverride,
      levelHistory: sheet.levelHistory.slice(0, -1),
    },
    entry,
  };
};
