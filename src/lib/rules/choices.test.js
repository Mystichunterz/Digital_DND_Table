import { describe, expect, it } from "vitest";
import { ABILITY_KEYS } from "./core";
import {
  FEATS,
  featAbilityOptions,
  findFeat,
  hitPointsPerLevelFromFeats,
  resolveFeat,
} from "./feats";
import {
  FIGHTING_STYLES,
  fightingStyleOptions,
  grantsFightingStyle,
} from "./fightingStyles";
import {
  METAMAGIC,
  metamagicCostText,
  metamagicKnownAtLevel,
  metamagicPicksAtLevel,
} from "./metamagic";
import { planLevelUp, planUndoLevelUp } from "./levelUp";
import { sanitizeSheet } from "./sheet";
import { BLANK_SHEET, SARIEL_SHEET } from "@/data/character/sheet";

const sariel = (patch = {}) =>
  sanitizeSheet({ ...SARIEL_SHEET, ...patch }, SARIEL_SHEET);

const newCharacter = (classId, level = 1, patch = {}) =>
  sanitizeSheet(
    {
      ...BLANK_SHEET,
      classes: [{ id: classId, level, subclass: "" }],
      ...patch,
    },
    BLANK_SHEET,
  );

const ids = (list) => list.map((entry) => entry.id);

describe("feat catalog", () => {
  it("lists the Player's Handbook feats once each", () => {
    expect(FEATS).toHaveLength(42);
    expect(new Set(ids(FEATS)).size).toBe(42);
    for (const feat of FEATS) {
      expect(feat.summary.length).toBeGreaterThan(20);
    }
  });

  it("finds a feat by id, by name in any case, or with its detail", () => {
    expect(findFeat("war-caster")?.name).toBe("War Caster");
    expect(findFeat("  great weapon MASTER ")?.id).toBe("great-weapon-master");
    expect(findFeat("Resilient (Constitution)")?.id).toBe("resilient");
    expect(findFeat("Gift of the Chromatic Dragon")).toBeNull();
    expect(findFeat("")).toBeNull();
  });

  it("knows which abilities a feat can raise", () => {
    expect(featAbilityOptions(findFeat("Actor"))).toEqual(["CHA"]);
    expect(featAbilityOptions(findFeat("Athlete"))).toEqual(["STR", "DEX"]);
    expect(featAbilityOptions(findFeat("Resilient"))).toEqual(ABILITY_KEYS);
    expect(featAbilityOptions(findFeat("Lucky"))).toEqual([]);
  });
});

describe("resolveFeat", () => {
  it("applies a fixed +1", () => {
    const result = resolveFeat({ name: "Keen Mind" }, sariel());
    expect(result).toMatchObject({
      name: "Keen Mind",
      asi: { INT: 1 },
      saveProficiency: null,
      problem: null,
    });
  });

  it("asks which ability when the feat offers a choice", () => {
    const sheet = sariel();
    expect(resolveFeat({ name: "Athlete" }, sheet).problem).toMatch(
      /Choose the ability/,
    );
    // Charisma is not one of Athlete's two.
    expect(
      resolveFeat({ name: "Athlete", ability: "CHA" }, sheet).problem,
    ).toMatch(/Choose the ability/);
    expect(resolveFeat({ name: "Athlete", ability: "DEX" }, sheet).asi).toEqual(
      { DEX: 1 },
    );
  });

  it("gives Resilient its saving throw and names the ability", () => {
    const sheet = sariel();
    expect(
      resolveFeat({ name: "Resilient", ability: "CON" }, sheet),
    ).toMatchObject({
      name: "Resilient (Constitution)",
      asi: { CON: 1 },
      saveProficiency: "CON",
    });
    // She already has Wisdom saves: the +1 still applies.
    expect(
      resolveFeat({ name: "Resilient", ability: "WIS" }, sheet),
    ).toMatchObject({ asi: { WIS: 1 }, saveProficiency: null });
  });

  it("stops a feat's +1 at 20", () => {
    const sheet = sariel({
      abilityScores: { ...SARIEL_SHEET.abilityScores, STR: 20 },
    });
    expect(resolveFeat({ name: "Heavy Armor Master" }, sheet)).toMatchObject({
      asi: {},
      isCapped: true,
      problem: null,
    });
  });

  it("refuses a feat already on the sheet, unless it can be repeated", () => {
    const sheet = sariel({ feats: ["Great Weapon Master", "Elemental Adept"] });
    expect(resolveFeat({ name: "great weapon master" }, sheet).problem).toMatch(
      /already on the sheet/,
    );
    expect(resolveFeat({ name: "Elemental Adept" }, sheet).problem).toBeNull();
  });

  it("records a feat it doesn't know without changing anything", () => {
    const result = resolveFeat({ name: "  Fey Touched " }, sariel());
    expect(result).toMatchObject({
      name: "Fey Touched",
      feat: null,
      asi: {},
      hpPerLevel: 0,
      problem: null,
    });
  });

  it("counts Tough's hit points per level", () => {
    expect(hitPointsPerLevelFromFeats(["Alert", "tough"])).toBe(2);
    expect(hitPointsPerLevelFromFeats([])).toBe(0);
  });
});

describe("fighting styles", () => {
  it("offers each class its own list", () => {
    expect(ids(fightingStyleOptions("paladin"))).toEqual([
      "defense",
      "dueling",
      "great-weapon-fighting",
      "protection",
    ]);
    expect(ids(fightingStyleOptions("ranger"))).toEqual([
      "archery",
      "defense",
      "dueling",
      "two-weapon-fighting",
    ]);
    expect(fightingStyleOptions("fighter")).toHaveLength(
      FIGHTING_STYLES.length,
    );
    expect(fightingStyleOptions("wizard")).toEqual([]);
  });

  it("leaves out a style already known", () => {
    expect(ids(fightingStyleOptions("paladin", ["defense"]))).not.toContain(
      "defense",
    );
  });

  it("is granted at Fighter 1, Paladin 2 and Ranger 2", () => {
    expect(grantsFightingStyle("fighter", 1)).toBe(true);
    expect(grantsFightingStyle("paladin", 2)).toBe(true);
    expect(grantsFightingStyle("ranger", 2)).toBe(true);
    expect(grantsFightingStyle("paladin", 1)).toBe(false);
    expect(grantsFightingStyle("sorcerer", 2)).toBe(false);
  });
});

describe("metamagic", () => {
  it("has ten options with tabletop costs", () => {
    expect(METAMAGIC).toHaveLength(10);
    const cost = Object.fromEntries(
      METAMAGIC.map((option) => [option.id, option.points]),
    );
    expect(cost["quickened-spell"]).toBe(2);
    expect(cost["heightened-spell"]).toBe(3);
    expect(cost["twinned-spell"]).toBeNull();
    expect(metamagicCostText(METAMAGIC[0])).toBe("Costs 1 sorcery point.");
    expect(
      metamagicCostText(METAMAGIC.find((o) => o.id === "twinned-spell")),
    ).toMatch(/per level of the spell/);
  });

  it("credits Seeking and Transmuted Spell to Tasha's", () => {
    for (const id of ["seeking-spell", "transmuted-spell"]) {
      expect(METAMAGIC.find((option) => option.id === id).source).toMatch(
        /Tasha/,
      );
    }
  });

  it("grants two at 3rd level and one more at 10th and 17th", () => {
    expect(metamagicPicksAtLevel("sorcerer", 3)).toBe(2);
    expect(metamagicPicksAtLevel("sorcerer", 10)).toBe(1);
    expect(metamagicPicksAtLevel("sorcerer", 17)).toBe(1);
    expect(metamagicPicksAtLevel("sorcerer", 4)).toBe(0);
    expect(metamagicPicksAtLevel("wizard", 3)).toBe(0);
    expect([2, 3, 9, 10, 17, 20].map(metamagicKnownAtLevel)).toEqual([
      0, 2, 2, 3, 4, 4,
    ]);
  });
});

describe("the sheet's choices", () => {
  it("seeds Sariel's fighting style and Metamagic from the sheet", () => {
    const sheet = sariel();
    expect(sheet.fightingStyles).toEqual(["great-weapon-fighting"]);
    expect(sheet.metamagic).toEqual(["quickened-spell", "twinned-spell"]);
    // A sheet saved before these fields existed gets them too.
    const { fightingStyles, metamagic, ...older } = SARIEL_SHEET;
    expect(fightingStyles).toBeDefined();
    expect(metamagic).toBeDefined();
    expect(sanitizeSheet(older, SARIEL_SHEET).metamagic).toEqual([
      "quickened-spell",
      "twinned-spell",
    ]);
  });

  it("drops ids that aren't in the catalogs", () => {
    const sheet = sariel({
      fightingStyles: ["defense", "wrestling", "defense"],
      metamagic: ["subtle-spell", "loud-spell"],
    });
    expect(sheet.fightingStyles).toEqual(["defense"]);
    expect(sheet.metamagic).toEqual(["subtle-spell"]);
  });

  it("starts a new character with neither", () => {
    const sheet = newCharacter("fighter");
    expect(sheet.fightingStyles).toEqual([]);
    expect(sheet.metamagic).toEqual([]);
  });
});

describe("level up — feats", () => {
  it("applies Resilient's +1 and saving throw, and undoes both", () => {
    const base = sariel();
    const plan = planLevelUp(base, {
      classId: "sorcerer",
      feat: "resilient",
      featAbility: "CON",
    });
    expect(plan.error).toBeUndefined();
    expect(plan.sheet.feats).toEqual([
      "Great Weapon Master",
      "Resilient (Constitution)",
    ]);
    expect(plan.sheet.abilityScores.CON).toBe(13);
    expect(plan.sheet.saveProficiencies).toEqual(["WIS", "CHA", "CON"]);
    expect(plan.entry).toMatchObject({
      feat: "Resilient (Constitution)",
      featAsi: { CON: 1 },
      featSave: "CON",
      asi: null,
    });

    const undone = planUndoLevelUp(plan.sheet);
    expect(undone.sheet.abilityScores).toEqual(base.abilityScores);
    expect(undone.sheet.saveProficiencies).toEqual(base.saveProficiencies);
    expect(undone.sheet.feats).toEqual(base.feats);
  });

  it("won't apply a feat that still needs its ability", () => {
    const base = sariel();
    const choice = { classId: "sorcerer", feat: "Resilient" };
    expect(planLevelUp(base, choice).error).toMatch(/Choose the ability/);

    const draft = planLevelUp(base, choice, { lenient: true });
    expect(draft.choiceProblem).toMatch(/Choose the ability/);
    expect(draft.sheet.abilityScores).toEqual(base.abilityScores);
  });

  it("won't take a feat twice", () => {
    expect(
      planLevelUp(sariel(), {
        classId: "sorcerer",
        feat: "Great Weapon Master",
      }).error,
    ).toMatch(/already on the sheet/);
  });

  it("back-dates Tough, then adds 2 at every later level", () => {
    const tough = planLevelUp(sariel(), { classId: "sorcerer", feat: "Tough" });
    // Sorcerer d6 average (4) + Constitution (1) + 2 × 10 levels.
    expect(tough.hpGain).toBe(25);

    const next = planLevelUp(tough.sheet, { classId: "paladin" });
    // Paladin d10 average (6) + Constitution (1) + Tough (2).
    expect(next.hpGain).toBe(9);
    expect(planUndoLevelUp(next.sheet).entry.hpGain).toBe(9);
  });

  it("counts a Constitution feat towards earlier levels' hit points", () => {
    const base = sariel({
      abilityScores: { ...SARIEL_SHEET.abilityScores, CON: 13 },
    });
    const plan = planLevelUp(base, { classId: "sorcerer", feat: "Durable" });
    expect(plan.sheet.abilityScores.CON).toBe(14);
    // 4 + the new +2, and +1 for each of the nine levels already gained.
    expect(plan.hpGain).toBe(15);
  });

  it("records a feat it doesn't know by name only", () => {
    const base = sariel();
    const plan = planLevelUp(base, {
      classId: "sorcerer",
      feat: "Fey Touched",
    });
    expect(plan.sheet.feats).toContain("Fey Touched");
    expect(plan.sheet.abilityScores).toEqual(base.abilityScores);
    expect(plan.entry.featAsi).toBeNull();
    expect(plan.feat.feat).toBeNull();
  });

  it("ignores a feat on a level without an improvement", () => {
    const plan = planLevelUp(sariel(), { classId: "paladin", feat: "Tough" });
    expect(plan.sheet.feats).toEqual(["Great Weapon Master"]);
    expect(plan.hpGain).toBe(7);
  });
});

describe("level up — fighting style", () => {
  it("asks a paladin for one at 2nd level", () => {
    const base = newCharacter("paladin");
    expect(planLevelUp(base, { classId: "paladin" }).error).toBe(
      "Choose a fighting style.",
    );

    const draft = planLevelUp(base, { classId: "paladin" }, { lenient: true });
    expect(draft.choiceProblem).toBe("Choose a fighting style.");
    expect(ids(draft.choices.fightingStyle.options)).toEqual([
      "defense",
      "dueling",
      "great-weapon-fighting",
      "protection",
    ]);
  });

  it("saves the style and takes it back on undo", () => {
    const base = newCharacter("paladin");
    const plan = planLevelUp(base, {
      classId: "paladin",
      fightingStyle: "defense",
    });
    expect(plan.sheet.fightingStyles).toEqual(["defense"]);
    expect(plan.entry.fightingStyle).toBe("defense");
    expect(planUndoLevelUp(plan.sheet).sheet.fightingStyles).toEqual([]);
  });

  it("refuses a style the class can't take", () => {
    expect(
      planLevelUp(newCharacter("paladin"), {
        classId: "paladin",
        fightingStyle: "archery",
      }).error,
    ).toBe("Choose a fighting style.");
  });

  it("offers a multiclass fighter the styles she doesn't have", () => {
    const draft = planLevelUp(
      sariel(),
      { classId: "fighter" },
      { lenient: true },
    );
    expect(ids(draft.choices.fightingStyle.options)).not.toContain(
      "great-weapon-fighting",
    );
    const plan = planLevelUp(sariel(), {
      classId: "fighter",
      fightingStyle: "defense",
    });
    expect(plan.sheet.fightingStyles).toEqual([
      "great-weapon-fighting",
      "defense",
    ]);
  });

  it("asks for nothing on other levels", () => {
    const plan = planLevelUp(sariel(), { classId: "paladin" });
    expect(plan.choices).toEqual({ fightingStyle: null, metamagic: null });
    expect(plan.choiceProblem).toBeNull();
  });
});

describe("level up — metamagic", () => {
  const sorcererTwo = () => newCharacter("sorcerer", 2);

  it("asks a sorcerer for two options at 3rd level", () => {
    const base = sorcererTwo();
    expect(planLevelUp(base, { classId: "sorcerer" }).error).toBe(
      "Choose 2 more Metamagic options.",
    );
    expect(
      planLevelUp(base, { classId: "sorcerer", metamagic: ["subtle-spell"] })
        .error,
    ).toBe("Choose 1 more Metamagic option.");

    const draft = planLevelUp(base, { classId: "sorcerer" }, { lenient: true });
    expect(draft.choices.metamagic).toMatchObject({ count: 2, picked: [] });
    expect(draft.choices.metamagic.options).toHaveLength(10);
  });

  it("saves the options and takes them back on undo", () => {
    const plan = planLevelUp(sorcererTwo(), {
      classId: "sorcerer",
      metamagic: ["quickened-spell", "twinned-spell"],
    });
    expect(plan.sheet.metamagic).toEqual(["quickened-spell", "twinned-spell"]);
    expect(planUndoLevelUp(plan.sheet).sheet.metamagic).toEqual([]);
  });

  it("takes no more than the level grants, and nothing invented", () => {
    const plan = planLevelUp(sorcererTwo(), {
      classId: "sorcerer",
      metamagic: [
        "loud-spell",
        "subtle-spell",
        "subtle-spell",
        "careful-spell",
        "distant-spell",
      ],
    });
    expect(plan.sheet.metamagic).toEqual(["subtle-spell", "careful-spell"]);
  });

  it("offers one more at 10th level, from the ones not yet known", () => {
    const base = newCharacter("sorcerer", 9, {
      metamagic: ["quickened-spell", "twinned-spell"],
    });
    const draft = planLevelUp(base, { classId: "sorcerer" }, { lenient: true });
    expect(draft.choices.metamagic.count).toBe(1);
    expect(ids(draft.choices.metamagic.options)).not.toContain(
      "quickened-spell",
    );

    // An option she already has doesn't count as the new pick.
    expect(
      planLevelUp(base, { classId: "sorcerer", metamagic: ["twinned-spell"] })
        .error,
    ).toBe("Choose 1 more Metamagic option.");
    expect(
      planLevelUp(base, { classId: "sorcerer", metamagic: ["subtle-spell"] })
        .sheet.metamagic,
    ).toEqual(["quickened-spell", "twinned-spell", "subtle-spell"]);
  });
});
