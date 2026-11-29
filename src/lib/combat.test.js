import { describe, expect, it } from "vitest";
import {
  attackOdds,
  buildAttack,
  combineRollModes,
  describeAttackBonus,
  divineSmiteDice,
  expectedDamage,
} from "./combat";
import { diceStats, formatDice, parseDice } from "./dice";

const TOKENS = { STR: 3, PROF: 3, CHA: 2, SPELL_ATK: 5 };

const longsword = (options = {}) =>
  buildAttack({
    attackFormula: "1d20 + {STR} + {PROF}",
    damageFormula: "1d10 + {STR}",
    tokenValues: TOKENS,
    ...options,
  });

describe("combineRollModes", () => {
  it("cancels advantage against disadvantage", () => {
    expect(combineRollModes("normal", "advantage")).toBe("advantage");
    expect(combineRollModes("disadvantage")).toBe("disadvantage");
    expect(combineRollModes("advantage", "disadvantage")).toBe("normal");
    expect(combineRollModes()).toBe("normal");
  });
});

describe("buildAttack", () => {
  it("resolves tokens into the attack and damage rolls", () => {
    const { attack, damage } = longsword();
    expect(formatDice(attack.roll)).toBe("1d20 + 3 + 3");
    expect(attack.avrae).toBe("!roll 1d20 + 3 + 3");
    expect(damage.avrae).toBe("!roll 1d10 + 3");
    expect(damage.avraeCrit).toBe("!roll 2d10 + 3");
  });

  it("rolls two d20s for advantage but tells Avrae with a flag", () => {
    const { attack } = longsword({ mode: "advantage" });
    expect(formatDice(attack.roll)).toBe("2d20kh1 + 3 + 3");
    expect(attack.avrae).toBe("!roll 1d20 + 3 + 3 adv");
    expect(longsword({ mode: "disadvantage" }).attack.avrae).toMatch(/ dis$/);
  });

  it("applies Great Weapon Master to both rolls", () => {
    const { attack, damage } = longsword({ greatWeaponMaster: true });
    expect(attack.avrae).toBe("!roll 1d20 + 3 + 3 - 5");
    expect(damage.avrae).toBe("!roll 1d10 + 3 + 10");
  });

  it("adds attack and damage riders", () => {
    const { attack, damage } = longsword({
      attackBonuses: [{ label: "Bless", expression: "1d4" }],
      damageBonuses: [
        { label: "Divine Smite", expression: "2d8" },
        { label: "Magic Weapon", expression: "1" },
      ],
    });
    expect(attack.avrae).toBe("!roll 1d20 + 3 + 3 + 1d4");
    expect(damage.avrae).toBe("!roll 1d10 + 3 + 2d8 + 1");
    // A crit doubles the smite dice too.
    expect(damage.avraeCrit).toBe("!roll 2d10 + 3 + 4d8 + 1");
  });

  it("applies Great Weapon Fighting to the damage dice", () => {
    expect(longsword({ greatWeaponFighting: "reroll" }).damage.avrae).toBe(
      "!roll 1d10ro<3 + 3",
    );
    expect(longsword({ greatWeaponFighting: "minimum" }).damage.avrae).toBe(
      "!roll 1d10mi3 + 3",
    );
  });

  it("has no attack for a formula without a d20, and no damage without one", () => {
    const healing = buildAttack({
      attackFormula: "",
      damageFormula: "2d4 + {CHA}",
      tokenValues: TOKENS,
    });
    expect(healing.attack).toBeNull();
    expect(healing.damage.avrae).toBe("!roll 2d4 + 2");

    const utility = buildAttack({
      attackFormula: "1d20 + 5",
      tokenValues: TOKENS,
    });
    expect(utility.damage).toBeNull();
    expect(utility.attack.avrae).toBe("!roll 1d20 + 5");
  });

  it("ignores a rider that isn't dice", () => {
    const { attack } = longsword({
      attackBonuses: [{ label: "Typo", expression: "banana" }],
    });
    expect(attack.avrae).toBe("!roll 1d20 + 3 + 3");
  });
});

describe("attackOdds", () => {
  const odds = (options) =>
    attackOdds({ bonus: longsword(options).attack.bonus, ...options });

  it("matches the textbook numbers for +6 against AC 15", () => {
    // Needs a 9+: faces 9–19 hit (11/20), 20 crits.
    const result = odds({ targetAc: 15 });
    expect(result.hit).toBeCloseTo(0.55, 10);
    expect(result.crit).toBeCloseTo(0.05, 10);
    expect(result.miss).toBeCloseTo(0.4, 10);
  });

  it("always misses on a 1 and always hits on a 20", () => {
    const hopeless = odds({ targetAc: 40 });
    expect(hopeless.hit).toBeCloseTo(0, 10);
    expect(hopeless.crit).toBeCloseTo(0.05, 10);

    const trivial = odds({ targetAc: 2 });
    expect(trivial.miss).toBeCloseTo(0.05, 10);
  });

  it("improves with advantage and worsens with disadvantage", () => {
    const advantage = odds({ targetAc: 15, mode: "advantage" });
    // P(miss) = (8/20)² = 0.16; P(crit) = 1 − (19/20)² = 0.0975
    expect(advantage.miss).toBeCloseTo(0.16, 10);
    expect(advantage.crit).toBeCloseTo(0.0975, 10);

    const disadvantage = odds({ targetAc: 15, mode: "disadvantage" });
    // P(hit or crit) = (12/20)² = 0.36; P(crit) = (1/20)² = 0.0025
    expect(disadvantage.hit + disadvantage.crit).toBeCloseTo(0.36, 10);
    expect(disadvantage.crit).toBeCloseTo(0.0025, 10);
  });

  it("counts Bless's d4 into the hit chance", () => {
    const blessed = odds({
      targetAc: 15,
      attackBonuses: [{ label: "Bless", expression: "1d4" }],
    });
    // With +6 the d20 needs 9 less the d4: 8+, 7+, 6+ or 5+. Short of the
    // crit on 20 that is 12, 13, 14 or 15 faces — 13.5 of 20 on average.
    expect(blessed.hit).toBeCloseTo(0.675, 10);
  });

  it("can widen the crit range", () => {
    expect(odds({ targetAc: 15, critFrom: 19 }).crit).toBeCloseTo(0.1, 10);
  });
});

describe("expectedDamage", () => {
  it("weights normal and critical damage by their chances", () => {
    const built = longsword();
    const odds = attackOdds({ bonus: built.attack.bonus, targetAc: 15 });
    // 0.55 × 8.5 + 0.05 × 14 = 5.375
    expect(expectedDamage({ odds, damage: built.damage })).toBeCloseTo(
      5.375,
      10,
    );
  });

  it("shows why Great Weapon Master pays off against low AC", () => {
    const perAttack = (options, targetAc) => {
      const built = longsword(options);
      return expectedDamage({
        odds: attackOdds({ bonus: built.attack.bonus, targetAc }),
        damage: built.damage,
      });
    };
    expect(perAttack({ greatWeaponMaster: true }, 12)).toBeGreaterThan(
      perAttack({}, 12),
    );
    expect(perAttack({ greatWeaponMaster: true }, 20)).toBeLessThan(
      perAttack({}, 20),
    );
  });

  it("returns null without a damage roll", () => {
    expect(
      expectedDamage({ odds: { hit: 1, crit: 0, miss: 0 }, damage: null }),
    ).toBeNull();
  });
});

describe("helpers", () => {
  it("describes an attack bonus with its dice", () => {
    expect(describeAttackBonus(longsword().attack.bonus)).toBe("+6");
    expect(
      describeAttackBonus(
        longsword({
          greatWeaponMaster: true,
          attackBonuses: [{ label: "Bless", expression: "1d4" }],
        }).attack.bonus,
      ),
    ).toBe("+1 + 1d4");
  });

  it("scales Divine Smite with the slot", () => {
    expect(divineSmiteDice(1)).toBe("2d8");
    expect(divineSmiteDice(2)).toBe("3d8");
    expect(divineSmiteDice(4)).toBe("5d8");
    expect(divineSmiteDice(9)).toBe("5d8");
    expect(divineSmiteDice(1, { versusFiendOrUndead: true })).toBe("3d8");
    expect(divineSmiteDice(0)).toBeNull();
    expect(diceStats(parseDice(divineSmiteDice(2))).average).toBeCloseTo(
      13.5,
      10,
    );
  });
});
