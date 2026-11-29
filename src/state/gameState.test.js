import { describe, expect, it } from "vitest";
import { parseDice } from "@/lib/dice";
import { readSlice, resetCharacterStoreForTests } from "./characterStore";
import {
  combatSettingsSlice,
  performRoll,
  clearRollLog,
  rollLogSlice,
} from "./combat";
import {
  companionsSlice,
  restCompanions,
  sanitizeCompanions,
} from "./companions";
import {
  conditionsSlice,
  healthSlice,
  identitySlice,
  resourceMaxSlice,
  resourcesSlice,
  sanitizeConditions,
  sanitizeHealth,
  sheetSlice,
} from "./slices";
import {
  applyDamageToHealth,
  applyHealingToHealth,
  getHealthStatus,
} from "./useHealth";

// Always yields the given d20 face.
const d20Rng = (face) => () => (face - 1) / 20 + 1e-9;

describe("slice defaults — the reference sheet", () => {
  it("seeds the sheet, health and resources from it", () => {
    expect(readSlice(sheetSlice).name).toBe("Sariel Hewlett");
    expect(readSlice(healthSlice)).toMatchObject({ currentHp: 61, maxHp: 61 });
    expect(readSlice(resourceMaxSlice)).toMatchObject({
      channelOath: 2,
      divineSense: 4,
      layOnHands: 30,
      sorceryPoints: 3,
    });
    // 3/3/3: the multiclass table's 4/3/3 less one 1st-level slot.
    expect(readSlice(resourceMaxSlice).spellSlots).toMatchObject({
      1: 3,
      2: 3,
      3: 3,
      4: 0,
    });
    expect(readSlice(resourcesSlice)).toEqual(readSlice(resourceMaxSlice));
  });

  it("keeps saved resource maximums over the defaults", () => {
    resetCharacterStoreForTests({
      document: { resourceMax: { channelOath: 1, spellSlots: { 1: 4 } } },
    });
    const max = readSlice(resourceMaxSlice);
    expect(max.channelOath).toBe(1);
    expect(max.spellSlots[1]).toBe(4);
    // Anything the save didn't mention falls back to the sheet.
    expect(max.layOnHands).toBe(30);
    expect(max.spellSlots[2]).toBe(3);
  });

  it("reads the gold the sidebar shows from the identity coins", () => {
    const gold = readSlice(identitySlice).coins.find(
      (coin) => coin.code === "GP",
    );
    expect(gold.value).toBe(860);
  });
});

describe("conditions", () => {
  it("always includes the permanent aura", () => {
    expect(sanitizeConditions(undefined).map((entry) => entry.id)).toEqual([
      "aura-of-protection",
    ]);
    expect(sanitizeConditions([]).map((entry) => entry.id)).toEqual([
      "aura-of-protection",
    ]);
  });

  it("reads a missing duration as until-removed and drops unknown ids", () => {
    const conditions = sanitizeConditions([
      { id: "bless", remainingTurns: 7 },
      { id: "hastened", remainingTurns: null },
      { id: "made-up", remainingTurns: 3 },
      { id: "bless", remainingTurns: 2 },
    ]);
    expect(conditions).toEqual([
      { id: "aura-of-protection", remainingTurns: Infinity },
      { id: "bless", remainingTurns: 7 },
      { id: "hastened", remainingTurns: Infinity },
    ]);
  });

  it("survives the trip through JSON", () => {
    resetCharacterStoreForTests({
      document: {
        conditions: JSON.parse(
          JSON.stringify([{ id: "bless", remainingTurns: Infinity }]),
        ),
      },
    });
    expect(readSlice(conditionsSlice)).toContainEqual({
      id: "bless",
      remainingTurns: Infinity,
    });
  });
});

describe("health", () => {
  const health = (overrides) => ({
    ...sanitizeHealth(undefined),
    ...overrides,
  });

  it("clamps what was saved", () => {
    expect(
      sanitizeHealth({ currentHp: 99, maxHp: 40, tempHp: -3 }),
    ).toMatchObject({ currentHp: 40, maxHp: 40, tempHp: 0 });
  });

  it("spends temporary hit points first", () => {
    expect(
      applyDamageToHealth(health({ currentHp: 30, tempHp: 5 }), 12),
    ).toMatchObject({ currentHp: 23, tempHp: 0 });
    expect(
      applyDamageToHealth(health({ currentHp: 30, tempHp: 5 }), 3),
    ).toMatchObject({ currentHp: 30, tempHp: 2 });
  });

  it("stops at zero and at the maximum", () => {
    expect(applyDamageToHealth(health({ currentHp: 4 }), 50).currentHp).toBe(0);
    expect(applyHealingToHealth(health({ currentHp: 58 }), 50).currentHp).toBe(
      61,
    );
  });

  it("clears death saves when healed from zero", () => {
    const dying = health({
      currentHp: 0,
      deathSaves: { successes: 1, failures: 2 },
    });
    expect(getHealthStatus(dying)).toBe("downed");
    expect(applyHealingToHealth(dying, 1).deathSaves).toEqual({
      successes: 0,
      failures: 0,
    });
    expect(
      getHealthStatus(
        health({ currentHp: 0, deathSaves: { successes: 0, failures: 3 } }),
      ),
    ).toBe("dead");
    expect(
      getHealthStatus(
        health({ currentHp: 0, deathSaves: { successes: 3, failures: 0 } }),
      ),
    ).toBe("stabilized");
  });

  it("ignores zero or negative amounts", () => {
    const start = health({ currentHp: 20 });
    expect(applyDamageToHealth(start, 0)).toBe(start);
    expect(applyHealingToHealth(start, -4)).toBe(start);
  });
});

describe("rolls", () => {
  it("logs a roll and returns its entry", () => {
    const entry = performRoll({
      label: "Main Attack",
      kind: "attack",
      roll: parseDice("1d20 + 6"),
      command: "!roll 1d20 + 6",
      notes: ["Bless"],
      rng: d20Rng(12),
    });
    expect(entry).toMatchObject({
      label: "Main Attack",
      kind: "attack",
      total: 18,
      text: "1d20 (12) + 6 = 18",
      natural: 12,
      outcome: null,
    });
    expect(readSlice(rollLogSlice)[0]).toEqual(entry);
  });

  it("spots criticals and natural ones on attack rolls only", () => {
    const attack = (face) =>
      performRoll({
        label: "x",
        kind: "attack",
        roll: parseDice("1d20 + 6"),
        rng: d20Rng(face),
      }).outcome;
    expect(attack(20)).toBe("crit");
    expect(attack(1)).toBe("fumble");

    const save = performRoll({
      label: "x",
      kind: "save",
      roll: parseDice("1d20 + 3"),
      rng: d20Rng(20),
    });
    expect(save.outcome).toBeNull();
  });

  it("judges advantage by the die that was kept", () => {
    const faces = [20, 4];
    let index = 0;
    const entry = performRoll({
      label: "x",
      kind: "attack",
      roll: parseDice("2d20kl1 + 6"),
      rng: () => (faces[index++ % 2] - 1) / 20 + 1e-9,
    });
    // Disadvantage keeps the 4: no crit despite the 20.
    expect(entry.natural).toBe(4);
    expect(entry.outcome).toBeNull();
  });

  it("keeps the newest rolls first and caps the log", () => {
    for (let index = 0; index < 50; index += 1) {
      performRoll({ label: `roll ${index}`, roll: parseDice("1d4") });
    }
    const log = readSlice(rollLogSlice);
    expect(log).toHaveLength(40);
    expect(log[0].label).toBe("roll 49");

    clearRollLog();
    expect(readSlice(rollLogSlice)).toEqual([]);
  });

  it("repairs saved combat settings", () => {
    resetCharacterStoreForTests({
      document: {
        combatSettings: { rollMode: "sideways", targetAc: 900, gwm: "yes" },
      },
    });
    expect(readSlice(combatSettingsSlice)).toEqual({
      rollLocally: true,
      rollMode: "normal",
      gwm: false,
      greatWeaponFighting: "reroll",
      targetAc: 15,
    });
  });
});

describe("companions", () => {
  it("starts the steed at full health and the second slot empty", () => {
    const state = sanitizeCompanions(undefined);
    expect(state.bearn.hp).toMatchObject({ currentHp: 25, maxHp: 25 });
    expect(state.bearn.usedTraits).toEqual([]);
    expect(state.jormir.custom).toBeNull();
  });

  it("only lets the empty slot be filled in", () => {
    const state = sanitizeCompanions({
      bearn: { custom: { name: "Impostor" } },
      jormir: {
        custom: { name: "  Pip  ", ac: 99, speed: 40 },
        hp: { maxHp: 7 },
      },
    });
    expect(state.bearn.custom).toBeNull();
    expect(state.jormir.custom).toMatchObject({
      name: "Pip",
      ac: 40,
      speed: 40,
    });
    expect(state.jormir.hp).toMatchObject({ currentHp: 7, maxHp: 7 });
  });

  it("restores hit points and traits on a long rest", () => {
    resetCharacterStoreForTests({
      document: {
        companions: {
          bearn: {
            hp: { currentHp: 3, maxHp: 25, tempHp: 4 },
            usedTraits: ["Fey Step"],
          },
        },
      },
    });
    restCompanions();
    expect(readSlice(companionsSlice).bearn).toMatchObject({
      hp: { currentHp: 25, maxHp: 25, tempHp: 0 },
      usedTraits: [],
    });
  });
});
