import { describe, expect, it } from "vitest";
import {
  durableMinimum,
  formatHitDice,
  hitDicePool,
  hitDieExpression,
  hitDieHealing,
  markHitDieSpent,
  recoverHitDice,
  remainingHitDice,
  sanitizeHitDiceState,
} from "./rest";

// Sariel: paladin 6, sorcerer 3.
const SARIEL_HIT_DICE = [
  { classId: "paladin", die: 10, count: 6 },
  { classId: "sorcerer", die: 6, count: 3 },
];

describe("hit dice pool", () => {
  it("pools dice by size, largest first", () => {
    expect(hitDicePool(SARIEL_HIT_DICE)).toEqual([
      { die: 10, total: 6 },
      { die: 6, total: 3 },
    ]);
    // Fighter 2 / paladin 3 share the d10.
    expect(
      hitDicePool([
        { die: 10, count: 2 },
        { die: 10, count: 3 },
      ]),
    ).toEqual([{ die: 10, total: 5 }]);
    expect(hitDicePool([])).toEqual([]);
  });

  it("shows what is left, capped at the pool", () => {
    const pool = hitDicePool(SARIEL_HIT_DICE);
    const dice = remainingHitDice(pool, { 10: 2, 6: 9 });
    expect(dice).toEqual([
      { die: 10, total: 6, remaining: 4 },
      { die: 6, total: 3, remaining: 0 },
    ]);
    expect(formatHitDice(dice, "remaining")).toBe("4d10");
    expect(formatHitDice(dice, "total")).toBe("6d10 + 3d6");
    expect(formatHitDice([], "total")).toBe("—");
  });

  it("repairs whatever was saved", () => {
    expect(sanitizeHitDiceState(null)).toEqual({ spent: {} });
    expect(
      sanitizeHitDiceState({ spent: { 10: 2, 6: -1, x: 3, 8: "1" } }),
    ).toEqual({ spent: { 10: 2, 8: 1 } });
    expect(markHitDieSpent({ 10: 1 }, 10)).toEqual({ 10: 2 });
    expect(markHitDieSpent({}, 6)).toEqual({ 6: 1 });
  });
});

describe("spending a hit die", () => {
  it("rolls the die plus Constitution", () => {
    expect(hitDieExpression(10, 3)).toBe("1d10 + 3");
    expect(hitDieExpression(8, 0)).toBe("1d8");
    expect(hitDieExpression(6, -1)).toBe("1d6 - 1");
  });

  it("never heals below zero", () => {
    expect(hitDieHealing(-1)).toBe(0);
    expect(hitDieHealing(9)).toBe(9);
  });

  it("gives Durable a floor of twice Constitution (at least 2)", () => {
    expect(durableMinimum(3)).toBe(6);
    expect(durableMinimum(0)).toBe(2);
    expect(hitDieExpression(10, 3, { durable: true })).toBe("1d10mi6 + 3");
    // The floor can't exceed the die.
    expect(hitDieExpression(6, 4, { durable: true })).toBe("1d6mi6 + 4");
  });
});

describe("long rest recovery", () => {
  const pool = hitDicePool(SARIEL_HIT_DICE);

  it("gives back half the total, biggest dice first", () => {
    // Nine dice: four come back, all d10s.
    expect(recoverHitDice(pool, { 10: 6, 6: 3 })).toEqual({ 10: 2, 6: 3 });
    // Two d10s and three d6s spent: the d10s first, then two d6s.
    expect(recoverHitDice(pool, { 10: 2, 6: 3 })).toEqual({ 6: 1 });
    expect(recoverHitDice(pool, {})).toEqual({});
  });

  it("always gives back at least one", () => {
    const single = hitDicePool([{ die: 8, count: 1 }]);
    expect(recoverHitDice(single, { 8: 1 })).toEqual({});
  });
});
