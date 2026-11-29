import { describe, expect, it } from "vitest";
import {
  buildActionRoll,
  isMeleeWeaponAttackAction,
  isWeaponAttackAction,
  pickRollKind,
} from "./avrae";
import { formatDice } from "./dice";

const TOKENS = { STR: 3, PROF: 3, CHA: 2, SPELL_ATK: 5 };

const longsword = {
  id: "main-attack",
  rolls: { attack: "1d20 + {STR} + {PROF}", damage: "1d10 + {STR}" },
  mechanics: [{ icon: "melee" }, { icon: "attack-roll" }],
};
const javelin = {
  id: "javelin",
  rolls: { attack: "1d20 + {STR} + {PROF}", damage: "1d6 + {STR}" },
  mechanics: [{ icon: "ranged" }, { icon: "attack-roll" }],
};
const fireBolt = {
  id: "firebolt",
  rolls: { attack: "1d20 + {SPELL_ATK}", damage: "2d10" },
  mechanics: [{ icon: "ranged" }],
};
const bless = { id: "bless", rolls: { damage: "+ 1d4" } };
const healingWord = { id: "healing-word", rolls: { damage: "2d4 + {CHA}" } };
const dash = { id: "dash", rolls: {} };

const EFFECTS = {
  attackBonuses: [{ label: "Bless", expression: "1d4" }],
  weaponAttackBonuses: [{ label: "Magic Weapon", expression: "1" }],
  weaponDamageBonuses: [
    { label: "Magic Weapon", expression: "1" },
    { label: "Divine Favor", expression: "1d4" },
  ],
  advantage: true,
};

const roll = (action, kind, options) =>
  buildActionRoll(action, kind, { tokenValues: TOKENS, ...options });

describe("pickRollKind", () => {
  it("rolls the attack, or the damage with Shift", () => {
    expect(pickRollKind(longsword, {})).toBe("attack");
    expect(pickRollKind(longsword, { shiftKey: true })).toBe("damage");
  });

  it("rolls the only roll an action has", () => {
    expect(pickRollKind(healingWord, {})).toBe("damage");
    expect(pickRollKind(healingWord, { shiftKey: true })).toBe("damage");
  });

  it("has nothing to roll for a plain action", () => {
    expect(pickRollKind(dash, {})).toBeNull();
    expect(pickRollKind(undefined, {})).toBeNull();
  });
});

describe("attack kinds", () => {
  it("tells weapon attacks from spell attacks, and melee from ranged", () => {
    expect(isWeaponAttackAction(longsword)).toBe(true);
    expect(isWeaponAttackAction(fireBolt)).toBe(false);
    expect(isMeleeWeaponAttackAction(longsword)).toBe(true);
    expect(isMeleeWeaponAttackAction(javelin)).toBe(false);
  });
});

describe("buildActionRoll", () => {
  it("is null when the action has no such roll", () => {
    expect(roll(dash, "attack")).toBeNull();
    expect(roll(healingWord, "attack")).toBeNull();
  });

  it("builds a plain weapon attack and its damage", () => {
    expect(roll(longsword, "attack")).toMatchObject({
      command: "!roll 1d20 + 3 + 3",
      kind: "attack",
      mode: "normal",
      notes: [],
    });
    expect(roll(longsword, "damage").command).toBe("!roll 1d10 + 3");
  });

  it("applies Great Weapon Master in melee only", () => {
    expect(roll(longsword, "attack", { gwm: true })).toMatchObject({
      command: "!roll 1d20 + 3 + 3 - 5",
      notes: ["GWM"],
    });
    expect(roll(longsword, "damage", { gwm: true }).command).toBe(
      "!roll 1d10 + 3 + 10",
    );
    expect(roll(javelin, "attack", { gwm: true }).command).toBe(
      "!roll 1d20 + 3 + 3",
    );
    expect(roll(fireBolt, "damage", { gwm: true }).command).toBe("!roll 2d10");
  });

  it("applies Great Weapon Fighting in melee only", () => {
    expect(
      roll(longsword, "damage", { greatWeaponFighting: "reroll" }).command,
    ).toBe("!roll 1d10ro<3 + 3");
    expect(
      roll(javelin, "damage", { greatWeaponFighting: "reroll" }).command,
    ).toBe("!roll 1d6 + 3");
  });

  it("adds condition effects: everything to weapons, only Bless to spells", () => {
    expect(roll(longsword, "attack", { effects: EFFECTS })).toMatchObject({
      command: "!roll 1d20 + 3 + 3 + 1d4 + 1 adv",
      mode: "advantage",
      notes: ["Bless", "Magic Weapon"],
    });
    expect(roll(longsword, "damage", { effects: EFFECTS }).command).toBe(
      "!roll 1d10 + 3 + 1 + 1d4",
    );
    expect(roll(fireBolt, "attack", { effects: EFFECTS }).command).toBe(
      "!roll 1d20 + 5 + 1d4 adv",
    );
    expect(roll(fireBolt, "damage", { effects: EFFECTS }).command).toBe(
      "!roll 2d10",
    );
  });

  it("rolls two d20s locally for advantage", () => {
    const built = roll(longsword, "attack", { mode: "advantage" });
    expect(formatDice(built.roll)).toBe("2d20kh1 + 3 + 3");
  });

  it("cancels the player's disadvantage against a granted advantage", () => {
    expect(
      roll(longsword, "attack", { mode: "disadvantage", effects: EFFECTS })
        .mode,
    ).toBe("normal");
  });

  it("doubles the dice for a critical", () => {
    expect(roll(longsword, "damage", { critical: true })).toMatchObject({
      command: "!roll 2d10 + 3",
      notes: ["Critical"],
    });
  });

  it("passes rider formulas through for pasting after another roll", () => {
    const built = roll(bless, "damage");
    expect(built).toMatchObject({ command: "+ 1d4", isRider: true });
    expect(formatDice(built.roll)).toBe("1d4");
  });

  it("substitutes tokens in a damage-only roll", () => {
    expect(roll(healingWord, "damage").command).toBe("!roll 2d4 + 2");
  });
});
