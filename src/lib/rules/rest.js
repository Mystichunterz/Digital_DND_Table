// Hit Dice and resting.
//
// A character's Hit Dice are pooled by die size: a paladin 6 / sorcerer 3
// has six d10s and three d6s. Spending one on a short rest heals the roll
// plus the Constitution modifier; a long rest gives back half the total
// (at least one), biggest dice first.

const toCount = (value) => {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

// [{ die, total }] from the sheet's per-class Hit Dice, largest die first.
export const hitDicePool = (hitDice = []) => {
  const totals = new Map();
  for (const entry of hitDice) {
    const die = toCount(entry?.die);
    const count = toCount(entry?.count);
    if (die > 0 && count > 0) {
      totals.set(die, (totals.get(die) ?? 0) + count);
    }
  }
  return [...totals.entries()]
    .map(([die, total]) => ({ die, total }))
    .sort((a, b) => b.die - a.die);
};

// Saved as { spent: { [die]: count } }. Counts above the pool are kept
// (an undone level-up can shrink the pool) and capped when read.
export const sanitizeHitDiceState = (raw) => {
  const source =
    raw && typeof raw === "object" && raw.spent && typeof raw.spent === "object"
      ? raw.spent
      : {};
  const spent = {};
  for (const [die, count] of Object.entries(source)) {
    const size = toCount(die);
    const used = toCount(count);
    if (size > 0 && used > 0) {
      spent[size] = used;
    }
  }
  return { spent };
};

// The pool with what is left of each die: [{ die, total, remaining }].
export const remainingHitDice = (pool, spent = {}) =>
  pool.map(({ die, total }) => ({
    die,
    total,
    remaining: Math.max(0, total - Math.min(total, toCount(spent[die]))),
  }));

// "4d10 + 3d6"; "—" for an empty pool.
export const formatHitDice = (entries, key = "total") => {
  const parts = entries
    .filter((entry) => entry[key] > 0)
    .map((entry) => `${entry[key]}d${entry.die}`);
  return parts.length > 0 ? parts.join(" + ") : "—";
};

export const markHitDieSpent = (spent, die) => ({
  ...spent,
  [die]: toCount(spent[die]) + 1,
});

// The Durable feat: a Hit Die rolled to heal counts as at least twice
// the Constitution modifier (minimum 2).
export const durableMinimum = (constitutionModifier) =>
  Math.max(2, 2 * constitutionModifier);

// The dice expression for spending one Hit Die, e.g. "1d10mi6 + 3".
export const hitDieExpression = (
  die,
  constitutionModifier,
  { durable } = {},
) => {
  const minimum = durable
    ? Math.min(durableMinimum(constitutionModifier), die)
    : 0;
  const dice = `1d${die}${minimum > 1 ? `mi${minimum}` : ""}`;
  if (constitutionModifier === 0) return dice;
  return constitutionModifier > 0
    ? `${dice} + ${constitutionModifier}`
    : `${dice} - ${Math.abs(constitutionModifier)}`;
};

// A roll never heals less than nothing, whatever the Constitution.
export const hitDieHealing = (rollTotal) => Math.max(0, Math.floor(rollTotal));

// What a long rest gives back: half the total Hit Dice (minimum one),
// largest dice first. Returns the new `spent` map.
export const recoverHitDice = (pool, spent = {}) => {
  const totalDice = pool.reduce((sum, entry) => sum + entry.total, 0);
  let budget = Math.max(1, Math.floor(totalDice / 2));
  const next = {};

  for (const { die, total } of pool) {
    const used = Math.min(total, toCount(spent[die]));
    const recovered = Math.min(used, budget);
    budget -= recovered;
    if (used - recovered > 0) {
      next[die] = used - recovered;
    }
  }

  return next;
};
