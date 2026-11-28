import { describe, expect, it } from "vitest";
import {
  abilityModifier,
  levelForXp,
  proficiencyBonusForLevel,
  spellSlotsForCasterLevel,
  xpForLevel,
} from "./core";
import { featuresForClassLevel, isAsiLevel } from "./classes";
import {
  deriveCharacter,
  ruleResourcesForSheet,
  sanitizeSheet,
  spellSlotsForClasses,
} from "./sheet";
import {
  hitPointGain,
  planLevelUp,
  planUndoLevelUp,
  validateAsi,
} from "./levelUp";
import { BLANK_SHEET, SARIEL_SHEET } from "@/data/character/sheet";

const sariel = () => sanitizeSheet(SARIEL_SHEET, SARIEL_SHEET);

const slotList = (slots) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => slots[n]);

describe("core rules", () => {
  it("computes ability modifiers", () => {
    expect([1, 8, 9, 10, 11, 14, 16, 20, 30].map(abilityModifier)).toEqual([
      -5, -1, -1, 0, 0, 2, 3, 5, 10,
    ]);
  });

  it("steps the proficiency bonus every four levels", () => {
    expect(
      [1, 4, 5, 8, 9, 12, 13, 16, 17, 20].map(proficiencyBonusForLevel),
    ).toEqual([2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
  });

  it("maps experience to level and back", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(6499)).toBe(4);
    expect(levelForXp(6500)).toBe(5);
    expect(levelForXp(999999)).toBe(20);
    expect(xpForLevel(9)).toBe(48000);
  });

  it("reads the multiclass spell slot table", () => {
    expect(slotList(spellSlotsForCasterLevel(0))).toEqual([
      0, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
    expect(slotList(spellSlotsForCasterLevel(6))).toEqual([
      4, 3, 3, 0, 0, 0, 0, 0, 0,
    ]);
    expect(slotList(spellSlotsForCasterLevel(20))).toEqual([
      4, 3, 3, 3, 3, 2, 2, 1, 1,
    ]);
  });
});

describe("spell slots by class mix", () => {
  it("uses a class's own progression when it is the only caster", () => {
    // A lone paladin gets slots from 2nd level, rounding up.
    expect(
      slotList(spellSlotsForClasses([{ id: "paladin", level: 1 }]).slots),
    ).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(
      slotList(spellSlotsForClasses([{ id: "paladin", level: 5 }]).slots),
    ).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
    expect(
      slotList(spellSlotsForClasses([{ id: "wizard", level: 3 }]).slots),
    ).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("adds half-caster levels rounded down when multiclassing", () => {
    const { casterLevel, slots } = spellSlotsForClasses([
      { id: "paladin", level: 6 },
      { id: "sorcerer", level: 3 },
    ]);
    expect(casterLevel).toBe(6);
    expect(slotList(slots)).toEqual([4, 3, 3, 0, 0, 0, 0, 0, 0]);
  });

  it("adds warlock pact slots on top", () => {
    const { slots } = spellSlotsForClasses([
      { id: "warlock", level: 3 },
      { id: "sorcerer", level: 1 },
    ]);
    // Sorcerer 1 → two 1st-level slots; Warlock 3 → two 2nd-level pact slots.
    expect(slotList(slots).slice(0, 3)).toEqual([2, 2, 0]);
  });

  it("gives non-casters nothing", () => {
    expect(
      slotList(spellSlotsForClasses([{ id: "fighter", level: 11 }]).slots),
    ).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });
});

describe("deriveCharacter — the reference sheet", () => {
  const derived = deriveCharacter(sariel());

  it("matches the sheet's modifiers and saving throws", () => {
    expect(derived.modifiers).toEqual({
      STR: 3,
      DEX: 2,
      CON: 1,
      INT: -1,
      WIS: 0,
      CHA: 2,
    });
    expect(
      Object.fromEntries(
        Object.entries(derived.saves).map(([key, save]) => [key, save.bonus]),
      ),
    ).toEqual({ STR: 3, DEX: 2, CON: 1, INT: -1, WIS: 3, CHA: 5 });
  });

  it("matches the sheet's skill bonuses", () => {
    const bonus = (name) => derived.skills[name].bonus;
    expect(bonus("Athletics")).toBe(6);
    expect(bonus("Acrobatics")).toBe(2);
    expect(bonus("Stealth")).toBe(2);
    expect(bonus("Arcana")).toBe(-1);
    expect(bonus("Insight")).toBe(3);
    expect(bonus("Perception")).toBe(3);
    expect(bonus("Medicine")).toBe(0);
    expect(bonus("Deception")).toBe(5);
    expect(bonus("Intimidation")).toBe(5);
    expect(bonus("Persuasion")).toBe(5);
    expect(bonus("Performance")).toBe(2);
  });

  it("matches the sheet's headline numbers", () => {
    expect(derived.totalLevel).toBe(9);
    expect(derived.proficiencyBonus).toBe(3);
    expect(derived.rulesProficiencyBonus).toBe(4);
    expect(derived.passivePerception).toBe(13);
    expect(derived.initiative).toBe(2);
    expect(derived.spellcastingAbility).toBe("CHA");
    expect(derived.spellDc).toBe(13);
    expect(derived.spellAttack).toBe(5);
    expect(derived.carryingCapacity).toBe(240);
    expect(derived.hitDice.map((dice) => `${dice.count}d${dice.die}`)).toEqual([
      "6d10",
      "3d6",
    ]);
  });

  it("feeds the calculator tokens", () => {
    expect(derived.tokenValues).toMatchObject({
      STR: 3,
      CHA: 2,
      PROF: 3,
      SPELL_ATK: 5,
      SPELL_DC: 13,
      LEVEL: 9,
    });
  });

  it("applies condition score changes before deriving", () => {
    const cursed = deriveCharacter(sariel(), {
      abilityScoreModifiers: { CHA: -5 },
    });
    expect(cursed.effectiveScores.CHA).toBe(9);
    expect(cursed.modifiers.CHA).toBe(-1);
    expect(cursed.spellDc).toBe(10);
  });

  it("follows the rules once the proficiency override is cleared", () => {
    const byTheBook = deriveCharacter({
      ...sariel(),
      proficiencyBonusOverride: null,
    });
    expect(byTheBook.proficiencyBonus).toBe(4);
    expect(byTheBook.skills.Athletics.bonus).toBe(7);
    expect(byTheBook.spellDc).toBe(14);
  });

  it("doubles the bonus for expertise", () => {
    const expert = deriveCharacter({
      ...sariel(),
      skillExpertise: ["Athletics"],
    });
    expect(expert.skills.Athletics.bonus).toBe(9);
    expect(expert.skills.Athletics.expertise).toBe(true);
  });
});

describe("sanitizeSheet", () => {
  it("returns the fallback for garbage", () => {
    expect(sanitizeSheet(null, SARIEL_SHEET).name).toBe("Sariel Hewlett");
    expect(sanitizeSheet("nope", BLANK_SHEET).classes).toEqual([
      { id: "fighter", level: 1, subclass: "" },
    ]);
  });

  it("clamps scores and levels and drops unknown skills", () => {
    const sheet = sanitizeSheet(
      {
        abilityScores: { STR: 99, DEX: -4, CON: "12" },
        classes: [
          { id: "Paladin", level: 40 },
          { id: "paladin", level: 2 },
          { level: 3 },
        ],
        skillProficiencies: ["Athletics", "Basket Weaving", "Athletics"],
        saveProficiencies: ["WIS", "LUCK"],
      },
      SARIEL_SHEET,
    );
    expect(sheet.abilityScores).toMatchObject({ STR: 30, DEX: 1, CON: 12 });
    // Missing scores fall back to the seed sheet.
    expect(sheet.abilityScores.CHA).toBe(14);
    expect(sheet.classes).toEqual([{ id: "paladin", level: 20, subclass: "" }]);
    expect(sheet.skillProficiencies).toEqual(["Athletics"]);
    expect(sheet.saveProficiencies).toEqual(["WIS"]);
  });

  it("keeps an explicit null proficiency override", () => {
    expect(
      sanitizeSheet({ proficiencyBonusOverride: null }, SARIEL_SHEET)
        .proficiencyBonusOverride,
    ).toBeNull();
    expect(sanitizeSheet({}, SARIEL_SHEET).proficiencyBonusOverride).toBe(3);
  });
});

describe("class features", () => {
  it("lists class and subclass features for a level", () => {
    const names = featuresForClassLevel(
      { id: "paladin", level: 7, subclass: "Oath of Vengeance" },
      7,
    ).map((feature) => feature.name);
    expect(names).toEqual(["Relentless Avenger"]);
  });

  it("keeps the generic placeholder when the subclass is unknown", () => {
    const names = featuresForClassLevel(
      { id: "paladin", level: 7, subclass: "Oath of Homebrew" },
      7,
    ).map((feature) => feature.name);
    expect(names).toEqual(["Sacred Oath feature"]);
  });

  it("appends the ASI on ASI levels", () => {
    const features = featuresForClassLevel({ id: "sorcerer", level: 4 }, 4);
    expect(features.at(-1).isAsi).toBe(true);
    expect(isAsiLevel("fighter", 6)).toBe(true);
    expect(isAsiLevel("paladin", 6)).toBe(false);
  });
});

describe("level up", () => {
  it("computes hit point gains", () => {
    expect(
      hitPointGain({ hitDie: 10, constitutionModifier: 1, method: "average" }),
    ).toBe(7);
    expect(
      hitPointGain({
        hitDie: 6,
        constitutionModifier: 1,
        method: "roll",
        roll: 6,
      }),
    ).toBe(7);
    // A bad roll with a penalty still grants 1.
    expect(
      hitPointGain({
        hitDie: 6,
        constitutionModifier: -3,
        method: "roll",
        roll: 1,
      }),
    ).toBe(1);
  });

  it("validates ability score improvements", () => {
    const scores = sariel().abilityScores;
    expect(validateAsi(scores, { STR: 2 })).toBeNull();
    expect(validateAsi(scores, { STR: 1, CON: 1 })).toBeNull();
    expect(validateAsi(scores, { STR: 1 })).toMatch(/1 more point/);
    expect(validateAsi(scores, { STR: 2, CON: 1 })).toMatch(/two points/);
    expect(validateAsi({ ...scores, STR: 19 }, { STR: 2 })).toMatch(/above 20/);
  });

  it("levels paladin 6 → 7", () => {
    const plan = planLevelUp(sariel(), { classId: "paladin" });
    expect(plan.error).toBeUndefined();
    expect(plan.classLevel).toBe(7);
    expect(plan.totalLevel).toBe(10);
    expect(plan.hpGain).toBe(7);
    expect(plan.features.map((feature) => feature.name)).toEqual([
      "Relentless Avenger",
    ]);
    expect(plan.resourceDelta).toEqual({ spellSlots: {}, layOnHands: 5 });
    expect(plan.preparedLimitDelta).toEqual({});
    expect(plan.sheet.classes[0]).toMatchObject({ id: "paladin", level: 7 });
    expect(plan.sheet.levelHistory).toHaveLength(1);
    // The sheet's +3 override stays unless the player opts out of it.
    expect(plan.proficiency).toMatchObject({
      before: 3,
      after: 3,
      rulesAfter: 4,
      overridden: true,
    });
  });

  it("levels sorcerer 3 → 4 with an ability score improvement", () => {
    const base = sariel();
    expect(planLevelUp(base, { classId: "sorcerer" }).error).toMatch(/Assign/);

    const plan = planLevelUp(base, { classId: "sorcerer", asi: { CHA: 2 } });
    expect(plan.error).toBeUndefined();
    expect(plan.sheet.abilityScores.CHA).toBe(16);
    expect(plan.hpGain).toBe(5);
    // Caster level 6 → 7 opens a 4th-level slot; one more sorcery point;
    // the higher Charisma lets the paladin side prepare one more spell.
    expect(plan.resourceDelta).toEqual({
      spellSlots: { 4: 1 },
      sorceryPoints: 1,
    });
    expect(plan.preparedLimitDelta).toEqual({ paladin: 1 });
  });

  it("takes a feat instead of the improvement", () => {
    const plan = planLevelUp(sariel(), {
      classId: "sorcerer",
      feat: "War Caster",
    });
    expect(plan.error).toBeUndefined();
    expect(plan.sheet.feats).toContain("War Caster");
    expect(plan.sheet.abilityScores.CHA).toBe(14);
    expect(plan.entry.feat).toBe("War Caster");
  });

  it("grants retroactive hit points when Constitution's modifier rises", () => {
    const base = {
      ...sariel(),
      abilityScores: { ...sariel().abilityScores, CON: 13 },
    };
    const plan = planLevelUp(base, {
      classId: "sorcerer",
      asi: { CON: 1, STR: 1 },
    });
    // d6 average (4) + new CON mod (2), plus 1 for each of the 9 levels
    // already gained.
    expect(plan.hpGain).toBe(6 + 9);
  });

  it("adds a new class at level 1", () => {
    const plan = planLevelUp(sariel(), {
      classId: "warlock",
      subclass: "The Fiend",
    });
    expect(plan.error).toBeUndefined();
    expect(plan.sheet.classes.at(-1)).toEqual({
      id: "warlock",
      level: 1,
      subclass: "The Fiend",
    });
    expect(plan.entry.addedClass).toBe(true);
    expect(plan.resourceDelta.spellSlots).toEqual({ 1: 1 });
  });

  it("can drop the proficiency override", () => {
    const plan = planLevelUp(sariel(), {
      classId: "paladin",
      useRulesProficiency: true,
    });
    expect(plan.sheet.proficiencyBonusOverride).toBeNull();
    expect(plan.proficiency).toMatchObject({ before: 3, after: 4 });
    expect(plan.entry.clearedProficiencyOverride).toBe(3);
  });

  it("refuses past level 20", () => {
    const capped = {
      ...sariel(),
      classes: [{ id: "paladin", level: 20, subclass: "" }],
    };
    expect(planLevelUp(capped, { classId: "paladin" }).error).toMatch(
      /maximum/,
    );
  });

  it("undoes the last level-up exactly", () => {
    const base = sariel();
    const plan = planLevelUp(base, {
      classId: "sorcerer",
      asi: { CHA: 2 },
      useRulesProficiency: true,
    });
    const undo = planUndoLevelUp(plan.sheet);
    expect(undo.error).toBeUndefined();
    expect(undo.sheet).toEqual(base);
    expect(undo.entry.hpGain).toBe(plan.hpGain);
  });

  it("undoing a multiclass dip removes the class", () => {
    const base = sariel();
    const plan = planLevelUp(base, { classId: "warlock" });
    expect(planUndoLevelUp(plan.sheet).sheet.classes).toEqual(base.classes);
  });

  it("has nothing to undo on a fresh sheet", () => {
    expect(planUndoLevelUp(sariel())).toBeNull();
  });

  it("won't undo against a hand-edited sheet", () => {
    const plan = planLevelUp(sariel(), { classId: "paladin" });
    const edited = {
      ...plan.sheet,
      classes: plan.sheet.classes.map((entry) =>
        entry.id === "paladin" ? { ...entry, level: 9 } : entry,
      ),
    };
    expect(planUndoLevelUp(edited).error).toMatch(/no longer matches/);
  });
});

describe("rule resources", () => {
  it("derives the pools the level-up flow adjusts", () => {
    expect(ruleResourcesForSheet(sariel())).toMatchObject({
      layOnHands: 30,
      sorceryPoints: 3,
      preparedLimits: { paladin: 5 },
    });
    expect(
      ruleResourcesForSheet(sanitizeSheet(BLANK_SHEET, BLANK_SHEET)),
    ).toMatchObject({
      layOnHands: 0,
      sorceryPoints: 0,
      preparedLimits: { paladin: 0 },
    });
  });
});
