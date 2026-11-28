// A small dice engine: parse an expression, roll it, and describe its
// odds. The syntax is the subset of Avrae's roller this app generates and
// that a player is likely to type:
//
//   2d6 + 1d8 - 2          dice and flat numbers, added or subtracted
//   2d20kh1 / 2d20kl1      keep the highest / lowest N (advantage)
//   2d6ro<3                reroll once any die below 3
//   2d6rr<3                reroll (repeatedly) any die below 3
//   1d10mi3                treat any die below 3 as a 3
//   2d8[radiant]           a bracketed note, kept for display
//
// Tokens such as {STR} must be substituted before parsing.

const MAX_DICE = 100;
const MAX_SIDES = 1000;

const TERM_PATTERN =
  /([+-])?\s*(?:(\d*)d(\d+)((?:kh\d+|kl\d+|ro<\d+|rr<\d+|mi\d+)*)|(\d+))\s*(?:\[([^\]]*)\])?/gi;

const MODIFIER_PATTERN = /(kh|kl|ro<|rr<|mi)(\d+)/gi;

const parseModifiers = (text) => {
  const modifiers = {
    keep: null,
    rerollOnceBelow: null,
    rerollBelow: null,
    minimum: null,
  };
  MODIFIER_PATTERN.lastIndex = 0;

  let match;
  while ((match = MODIFIER_PATTERN.exec(text)) !== null) {
    const amount = parseInt(match[2], 10);
    switch (match[1].toLowerCase()) {
      case "kh":
        modifiers.keep = { mode: "highest", count: amount };
        break;
      case "kl":
        modifiers.keep = { mode: "lowest", count: amount };
        break;
      case "ro<":
        modifiers.rerollOnceBelow = amount;
        break;
      case "rr<":
        modifiers.rerollBelow = amount;
        break;
      default:
        modifiers.minimum = amount;
    }
  }

  return modifiers;
};

// → { terms, error }. `error` is null for a valid expression.
export const parseDice = (expression) => {
  const source = typeof expression === "string" ? expression.trim() : "";
  if (source === "") {
    return { terms: [], error: "Nothing to roll." };
  }

  const terms = [];
  let consumed = "";
  TERM_PATTERN.lastIndex = 0;

  let match;
  while ((match = TERM_PATTERN.exec(source)) !== null) {
    if (match[0] === "") {
      TERM_PATTERN.lastIndex += 1;
      continue;
    }
    consumed += match[0];
    const sign = match[1] === "-" ? -1 : 1;
    const label = match[6]?.trim() || null;

    if (match[3] !== undefined) {
      const count = match[2] === "" ? 1 : parseInt(match[2], 10);
      const sides = parseInt(match[3], 10);

      if (count < 1 || count > MAX_DICE) {
        return { terms: [], error: `Roll between 1 and ${MAX_DICE} dice.` };
      }
      if (sides < 2 || sides > MAX_SIDES) {
        return {
          terms: [],
          error: `Dice need between 2 and ${MAX_SIDES} sides.`,
        };
      }

      const modifiers = parseModifiers(match[4] ?? "");
      if (
        modifiers.keep &&
        (modifiers.keep.count < 1 || modifiers.keep.count > count)
      ) {
        return { terms: [], error: "Can't keep more dice than are rolled." };
      }
      if (modifiers.rerollBelow !== null && modifiers.rerollBelow > sides) {
        return { terms: [], error: "That reroll would never stop." };
      }

      terms.push({ kind: "dice", sign, count, sides, label, ...modifiers });
    } else {
      terms.push({
        kind: "flat",
        sign,
        value: parseInt(match[5], 10),
        label,
      });
    }
  }

  // Anything the pattern skipped over is a typo, not a term.
  const strip = (text) => text.replace(/\s+/g, "");
  if (terms.length === 0 || strip(consumed) !== strip(source)) {
    return { terms: [], error: "Couldn't read that as dice." };
  }

  return { terms, error: null };
};

// Doubles the number of dice in every dice term (a critical hit). Keep
// counts are left alone: crits apply to damage, which doesn't use them.
export const doubleDice = (parsed) => ({
  ...parsed,
  terms: parsed.terms.map((term) =>
    term.kind === "dice" ? { ...term, count: term.count * 2 } : term,
  ),
});

const rollFace = (sides, rng) => Math.floor(rng() * sides) + 1;

const rollDie = (term, rng) => {
  let value = rollFace(term.sides, rng);
  const discarded = [];

  if (term.rerollBelow !== null) {
    while (value < term.rerollBelow) {
      discarded.push(value);
      value = rollFace(term.sides, rng);
    }
  } else if (term.rerollOnceBelow !== null && value < term.rerollOnceBelow) {
    discarded.push(value);
    value = rollFace(term.sides, rng);
  }

  const raised = term.minimum !== null && value < term.minimum;
  return {
    value: raised ? term.minimum : value,
    natural: value,
    discarded,
    kept: true,
  };
};

// → { total, terms: [{ ...term, dice: [{ value, natural, discarded, kept }],
//      subtotal }] }. `rng` returns a float in [0, 1).
export const rollDice = (parsed, { rng = Math.random } = {}) => {
  const terms = parsed.terms.map((term) => {
    if (term.kind === "flat") {
      return { ...term, subtotal: term.sign * term.value };
    }

    const dice = Array.from({ length: term.count }, () => rollDie(term, rng));

    if (term.keep) {
      const order = dice
        .map((die, index) => ({ index, value: die.value }))
        .sort((a, b) =>
          term.keep.mode === "highest" ? b.value - a.value : a.value - b.value,
        );
      const keptIndexes = new Set(
        order.slice(0, term.keep.count).map((entry) => entry.index),
      );
      dice.forEach((die, index) => {
        die.kept = keptIndexes.has(index);
      });
    }

    const sum = dice.reduce(
      (total, die) => total + (die.kept ? die.value : 0),
      0,
    );
    return { ...term, dice, subtotal: term.sign * sum };
  });

  return {
    terms,
    total: terms.reduce((total, term) => total + term.subtotal, 0),
  };
};

// ── odds ──────────────────────────────────────────────────────────────

// Probability of each face of one die, after rerolls and minimums.
// Returns a Map(value → probability).
const dieDistribution = (term) => {
  const { sides } = term;
  const base = new Map();

  if (term.rerollBelow !== null) {
    const kept = sides - term.rerollBelow + 1;
    for (let face = term.rerollBelow; face <= sides; face += 1) {
      base.set(face, 1 / kept);
    }
  } else if (term.rerollOnceBelow !== null) {
    const rerollChance =
      (Math.min(term.rerollOnceBelow, sides + 1) - 1) / sides;
    for (let face = 1; face <= sides; face += 1) {
      const first = face >= term.rerollOnceBelow ? 1 / sides : 0;
      base.set(face, first + rerollChance / sides);
    }
  } else {
    for (let face = 1; face <= sides; face += 1) {
      base.set(face, 1 / sides);
    }
  }

  if (term.minimum === null) {
    return base;
  }

  const raised = new Map();
  for (const [face, chance] of base) {
    const value = Math.max(face, term.minimum);
    raised.set(value, (raised.get(value) ?? 0) + chance);
  }
  return raised;
};

const convolve = (left, right) => {
  const result = new Map();
  for (const [a, pa] of left) {
    for (const [b, pb] of right) {
      result.set(a + b, (result.get(a + b) ?? 0) + pa * pb);
    }
  }
  return result;
};

// Largest keep-term this module will enumerate exactly (4d6kh3 is 1,296
// outcomes; 6d20 would be 64 million).
const MAX_KEEP_OUTCOMES = 250_000;

const keepDistribution = (term) => {
  const faces = [...dieDistribution(term)];
  if (faces.length ** term.count > MAX_KEEP_OUTCOMES) {
    return null;
  }

  const result = new Map();
  const walk = (depth, values, chance) => {
    if (depth === term.count) {
      const sorted = [...values].sort((a, b) =>
        term.keep.mode === "highest" ? b - a : a - b,
      );
      const sum = sorted
        .slice(0, term.keep.count)
        .reduce((total, value) => total + value, 0);
      result.set(sum, (result.get(sum) ?? 0) + chance);
      return;
    }
    for (const [face, faceChance] of faces) {
      values.push(face);
      walk(depth + 1, values, chance * faceChance);
      values.pop();
    }
  };
  walk(0, [], 1);
  return result;
};

const termDistribution = (term) => {
  if (term.kind === "flat") {
    return new Map([[term.sign * term.value, 1]]);
  }

  let distribution;
  if (term.keep) {
    distribution = keepDistribution(term);
    if (!distribution) {
      return null;
    }
  } else {
    const single = dieDistribution(term);
    distribution = single;
    for (let index = 1; index < term.count; index += 1) {
      distribution = convolve(distribution, single);
    }
  }

  if (term.sign === 1) {
    return distribution;
  }
  return new Map([...distribution].map(([value, chance]) => [-value, chance]));
};

// Exact distribution of the expression's total as a Map(total → chance),
// or null when a keep-term is too large to enumerate.
export const diceDistribution = (parsed) => {
  let distribution = new Map([[0, 1]]);
  for (const term of parsed.terms) {
    const next = termDistribution(term);
    if (!next) {
      return null;
    }
    distribution = convolve(distribution, next);
  }
  return distribution;
};

// → { min, max, average } — average is null when it can't be computed.
export const diceStats = (parsed) => {
  const distribution = diceDistribution(parsed);

  if (distribution) {
    let min = Infinity;
    let max = -Infinity;
    let average = 0;
    for (const [value, chance] of distribution) {
      if (chance <= 0) continue;
      min = Math.min(min, value);
      max = Math.max(max, value);
      average += value * chance;
    }
    return { min, max, average };
  }

  // Too large to enumerate: bounds only.
  let min = 0;
  let max = 0;
  for (const term of parsed.terms) {
    if (term.kind === "flat") {
      min += term.sign * term.value;
      max += term.sign * term.value;
      continue;
    }
    const count = term.keep ? term.keep.count : term.count;
    const low = count * Math.max(1, term.minimum ?? 1, term.rerollBelow ?? 1);
    const high = count * term.sides;
    min += term.sign === 1 ? low : -high;
    max += term.sign === 1 ? high : -low;
  }
  return { min, max, average: null };
};

// ── formatting ────────────────────────────────────────────────────────

const describeModifiers = (term) =>
  [
    term.keep
      ? `${term.keep.mode === "highest" ? "kh" : "kl"}${term.keep.count}`
      : "",
    term.rerollOnceBelow !== null ? `ro<${term.rerollOnceBelow}` : "",
    term.rerollBelow !== null ? `rr<${term.rerollBelow}` : "",
    term.minimum !== null ? `mi${term.minimum}` : "",
  ].join("");

const describeTerm = (term) =>
  term.kind === "flat"
    ? String(term.value)
    : `${term.count}d${term.sides}${describeModifiers(term)}`;

// Canonical text for a parsed expression: "1d10ro<3 + 3 + 2d8".
export const formatDice = (parsed, { labels = false } = {}) =>
  parsed.terms
    .map((term, index) => {
      const text =
        describeTerm(term) + (labels && term.label ? ` [${term.label}]` : "");
      if (index === 0) {
        return term.sign === -1 ? `-${text}` : text;
      }
      return `${term.sign === -1 ? "-" : "+"} ${text}`;
    })
    .join(" ");

// "1d20 (14) + 6 = 20" — the rolled dice in brackets, dropped or rerolled
// ones struck through with ~.
export const formatRoll = (result) => {
  const parts = result.terms.map((term, index) => {
    const lead =
      index === 0
        ? term.sign === -1
          ? "-"
          : ""
        : term.sign === -1
          ? "- "
          : "+ ";

    if (term.kind === "flat") {
      return `${lead}${term.value}`;
    }

    const faces = term.dice
      .map((die) => {
        const discarded = die.discarded.map((value) => `~${value}~`);
        const shown = die.kept ? String(die.value) : `~${die.value}~`;
        return [...discarded, shown].join(" ");
      })
      .join(", ");
    return `${lead}${describeTerm(term)} (${faces})`;
  });

  return `${parts.join(" ")} = ${result.total}`;
};
