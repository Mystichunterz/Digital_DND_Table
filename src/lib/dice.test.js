import { describe, expect, it } from "vitest";
import {
  diceDistribution,
  diceStats,
  doubleDice,
  formatDice,
  formatRoll,
  parseDice,
  rollDice,
} from "./dice";

// A deterministic "random" source: yields the given die faces in order
// for dice of the given size.
const facesRng = (sides, faces) => {
  let index = 0;
  return () => {
    const face = faces[index % faces.length];
    index += 1;
    return (face - 1) / sides + 1e-9;
  };
};

const parse = (expression) => {
  const parsed = parseDice(expression);
  expect(parsed.error).toBeNull();
  return parsed;
};

describe("parseDice", () => {
  it("reads dice, flats and signs", () => {
    expect(parse("2d6 + 1d8 - 2").terms).toMatchObject([
      { kind: "dice", sign: 1, count: 2, sides: 6 },
      { kind: "dice", sign: 1, count: 1, sides: 8 },
      { kind: "flat", sign: -1, value: 2 },
    ]);
  });

  it("defaults the dice count to one and tolerates no spaces", () => {
    expect(parse("d20+5").terms).toMatchObject([
      { kind: "dice", count: 1, sides: 20 },
      { kind: "flat", value: 5 },
    ]);
  });

  it("reads keep, reroll and minimum modifiers", () => {
    expect(parse("2d20kh1").terms[0].keep).toEqual({
      mode: "highest",
      count: 1,
    });
    expect(parse("2d20kl1").terms[0].keep).toEqual({
      mode: "lowest",
      count: 1,
    });
    expect(parse("2d6ro<3").terms[0].rerollOnceBelow).toBe(3);
    expect(parse("2d6rr<3").terms[0].rerollBelow).toBe(3);
    expect(parse("1d10mi3").terms[0].minimum).toBe(3);
  });

  it("keeps bracketed notes as labels", () => {
    expect(parse("1d10 + 2d8[radiant]").terms[1].label).toBe("radiant");
  });

  it("accepts a leading sign (a rider pasted after another roll)", () => {
    expect(parse("+ 1d4").terms).toMatchObject([
      { kind: "dice", sign: 1, count: 1, sides: 4 },
    ]);
  });

  it("rejects things that aren't dice", () => {
    for (const bad of [
      "",
      "   ",
      "banana",
      "1d20 + foo",
      "1d20 ++ 5",
      "{STR}",
    ]) {
      expect(parseDice(bad).error).toBeTruthy();
    }
  });

  it("rejects impossible dice", () => {
    expect(parseDice("0d6").error).toBeTruthy();
    expect(parseDice("1d1").error).toBeTruthy();
    expect(parseDice("500d6").error).toBeTruthy();
    expect(parseDice("2d6kh3").error).toMatch(/keep/i);
    expect(parseDice("1d6rr<7").error).toMatch(/never stop/i);
  });
});

describe("rollDice", () => {
  it("sums dice and flats", () => {
    const result = rollDice(parse("2d6 + 3"), { rng: facesRng(6, [4, 5]) });
    expect(result.total).toBe(12);
    expect(result.terms[0].dice.map((die) => die.value)).toEqual([4, 5]);
  });

  it("keeps the highest for advantage and the lowest for disadvantage", () => {
    expect(
      rollDice(parse("2d20kh1 + 6"), { rng: facesRng(20, [7, 15]) }).total,
    ).toBe(21);
    expect(
      rollDice(parse("2d20kl1 + 6"), { rng: facesRng(20, [7, 15]) }).total,
    ).toBe(13);
  });

  it("marks the dropped die", () => {
    const result = rollDice(parse("2d20kh1"), { rng: facesRng(20, [7, 15]) });
    expect(result.terms[0].dice.map((die) => die.kept)).toEqual([false, true]);
  });

  it("rerolls a low die once", () => {
    // First die 1 → rerolled to 2 (kept even though still low); second die 5.
    const result = rollDice(parse("2d6ro<3"), { rng: facesRng(6, [1, 2, 5]) });
    expect(result.total).toBe(7);
    expect(result.terms[0].dice[0].discarded).toEqual([1]);
  });

  it("rerolls until the die clears the threshold", () => {
    const result = rollDice(parse("1d6rr<3"), { rng: facesRng(6, [1, 2, 4]) });
    expect(result.total).toBe(4);
    expect(result.terms[0].dice[0].discarded).toEqual([1, 2]);
  });

  it("raises low dice to the minimum", () => {
    const result = rollDice(parse("2d10mi3"), { rng: facesRng(10, [1, 8]) });
    expect(result.total).toBe(11);
    expect(result.terms[0].dice[0]).toMatchObject({ value: 3, natural: 1 });
  });

  it("subtracts negative terms", () => {
    expect(rollDice(parse("1d20 - 5"), { rng: facesRng(20, [12]) }).total).toBe(
      7,
    );
  });

  it("always lands inside the expression's range", () => {
    const parsed = parse("3d8ro<3 + 2d4 - 1");
    const { min, max } = diceStats(parsed);
    for (let index = 0; index < 500; index += 1) {
      const { total } = rollDice(parsed);
      expect(total).toBeGreaterThanOrEqual(min);
      expect(total).toBeLessThanOrEqual(max);
    }
  });
});

describe("diceStats", () => {
  const stats = (expression) => diceStats(parse(expression));

  it("gives range and average for plain dice", () => {
    expect(stats("2d6 + 3")).toMatchObject({ min: 5, max: 15 });
    expect(stats("2d6 + 3").average).toBeCloseTo(10, 10);
    expect(stats("1d20 - 5")).toMatchObject({ min: -4, max: 15 });
    expect(stats("1d20 - 5").average).toBeCloseTo(5.5, 10);
  });

  it("knows advantage and disadvantage averages", () => {
    expect(stats("2d20kh1").average).toBeCloseTo(13.825, 5);
    expect(stats("2d20kl1").average).toBeCloseTo(7.175, 5);
  });

  it("knows the 4d6-drop-lowest average", () => {
    expect(stats("4d6kh3").average).toBeCloseTo(12.2446, 3);
  });

  it("accounts for Great Weapon Fighting rerolls", () => {
    // 2d6 rerolling 1s and 2s once averages 8⅓.
    expect(stats("2d6ro<3").average).toBeCloseTo(25 / 3, 5);
    expect(stats("1d10ro<3").average).toBeCloseTo(6.3, 5);
  });

  it("accounts for minimums", () => {
    // d10 with 1 and 2 counted as 3: (3·3 + 4+…+10) / 10 = 5.8
    expect(stats("1d10mi3")).toMatchObject({ min: 3, max: 10 });
    expect(stats("1d10mi3").average).toBeCloseTo(5.8, 5);
  });

  it("doubles dice, not flats, on a crit", () => {
    const crit = diceStats(doubleDice(parse("1d10 + 3 + 2d8")));
    expect(crit).toMatchObject({ min: 9, max: 55 });
    expect(crit.average).toBeCloseTo(32, 10);
  });

  it("distributes probability over every total", () => {
    const distribution = diceDistribution(parse("2d6"));
    expect(distribution.get(7)).toBeCloseTo(6 / 36, 10);
    expect(distribution.get(2)).toBeCloseTo(1 / 36, 10);
    const sum = [...distribution.values()].reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 10);
  });

  it("falls back to bounds when a keep is too large to enumerate", () => {
    expect(stats("10d20kh3")).toEqual({ min: 3, max: 60, average: null });
  });
});

describe("formatting", () => {
  it("writes a canonical expression", () => {
    expect(formatDice(parse("1d10ro<3+3 -2 + 2d8[radiant]"))).toBe(
      "1d10ro<3 + 3 - 2 + 2d8",
    );
    expect(formatDice(parse("1d10 + 2d8[radiant]"), { labels: true })).toBe(
      "1d10 + 2d8 [radiant]",
    );
  });

  it("writes out a roll with its dice", () => {
    const result = rollDice(parse("2d20kh1 + 6"), {
      rng: facesRng(20, [7, 15]),
    });
    expect(formatRoll(result)).toBe("2d20kh1 (~7~, 15) + 6 = 21");
  });
});
