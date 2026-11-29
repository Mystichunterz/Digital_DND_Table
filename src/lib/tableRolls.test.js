import { describe, expect, it } from "vitest";
import { ACTIONS } from "@/data/actionsCatalog";
import { collectRollEffects } from "@/data/conditionsCatalog";
import { buildActionRoll, isMeleeWeaponAttackAction } from "./avrae";
import { conditionRollMode } from "./combat";
import { formatDice } from "./dice";
import { fightingStyleBonuses } from "./rules/fightingStyles";
import { metamagicCost } from "./rules/metamagic";

const TOKENS = { STR: 3, DEX: 1, PROF: 3, CHA: 2, SPELL_ATK: 5 };
const action = (id) => ACTIONS.find((entry) => entry.id === id);
const effectsOf = (...ids) =>
  collectRollEffects(ids.map((id) => ({ id, remainingTurns: Infinity })));

describe("conditions on attack rolls", () => {
  it("rolls with disadvantage while poisoned and says so", () => {
    const built = buildActionRoll(action("main-attack"), "attack", {
      tokenValues: TOKENS,
      effects: effectsOf("poisoned"),
    });
    expect(built.mode).toBe("disadvantage");
    expect(built.command).toMatch(/ dis$/);
    expect(built.notes).toContain("Poisoned");
  });

  it("cancels Vow of Enmity's advantage against Prone", () => {
    const built = buildActionRoll(action("main-attack"), "attack", {
      tokenValues: TOKENS,
      effects: effectsOf("vow-of-enmity", "prone"),
    });
    expect(built.mode).toBe("normal");
    expect(built.notes).toEqual(
      expect.arrayContaining(["Vow of Enmity", "Prone"]),
    );
  });

  it("explains the imposed mode for the toggle", () => {
    expect(conditionRollMode(effectsOf()).forced).toBeNull();
    expect(conditionRollMode(effectsOf("blinded"))).toEqual({
      forced: "disadvantage",
      reason: "disadvantage from Blinded",
    });
    expect(conditionRollMode(effectsOf("invisible", "poisoned"))).toEqual({
      forced: "normal",
      reason: "advantage (Invisible) and disadvantage (Poisoned) cancel out",
    });
  });
});

describe("ranged common actions", () => {
  it("keeps Great Weapon Master off Ranged and Throw", () => {
    expect(isMeleeWeaponAttackAction(action("main-attack"))).toBe(true);
    expect(isMeleeWeaponAttackAction(action("ranged-attack"))).toBe(false);
    expect(isMeleeWeaponAttackAction(action("throw"))).toBe(false);

    const built = buildActionRoll(action("ranged-attack"), "attack", {
      tokenValues: TOKENS,
      gwm: true,
    });
    expect(built.notes).not.toContain("GWM");
  });
});

describe("fighting styles", () => {
  it("adds Archery to ranged weapons but not thrown ones", () => {
    const ranged = buildActionRoll(action("ranged-attack"), "attack", {
      tokenValues: TOKENS,
      fightingStyles: ["archery"],
    });
    expect(formatDice(ranged.roll)).toBe("1d20 + 3 + 3 + 2");
    expect(ranged.notes).toContain("Archery");

    const javelin = buildActionRoll(action("javelin"), "attack", {
      tokenValues: TOKENS,
      fightingStyles: ["archery"],
    });
    expect(javelin.notes).not.toContain("Archery");
  });

  it("adds Dueling to one-handed melee damage", () => {
    const options = {
      tokenValues: TOKENS,
      fightingStyles: ["dueling"],
    };
    const oneHanded = buildActionRoll(action("main-attack"), "damage", {
      ...options,
      wielding: { oneHandedMelee: true },
    });
    expect(formatDice(oneHanded.roll)).toBe("1d10 + 3 + 2");
    expect(oneHanded.notes).toContain("Dueling");

    const twoHanded = buildActionRoll(action("main-attack"), "damage", {
      ...options,
      wielding: { oneHandedMelee: false },
    });
    expect(twoHanded.notes).not.toContain("Dueling");
  });

  it("leaves spells and other styles alone", () => {
    expect(
      fightingStyleBonuses(
        ["archery", "dueling"],
        { isWeapon: false, isRanged: true },
        { oneHandedMelee: true },
      ),
    ).toEqual({ attackBonuses: [], damageBonuses: [] });
    expect(
      fightingStyleBonuses(["great-weapon-fighting", "defense"], {
        isWeapon: true,
      }),
    ).toEqual({ attackBonuses: [], damageBonuses: [] });
  });
});

describe("Metamagic costs", () => {
  it("charges Twinned Spell the spell's level, and 1 for a cantrip", () => {
    const twinned = { id: "twinned-spell", points: null };
    expect(metamagicCost(twinned, 0)).toBe(1);
    expect(metamagicCost(twinned, 1)).toBe(1);
    expect(metamagicCost(twinned, 3)).toBe(3);
    expect(metamagicCost({ id: "quickened-spell", points: 2 }, 5)).toBe(2);
  });
});
