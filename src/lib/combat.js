import {
  diceDistribution,
  diceStats,
  doubleDice,
  formatDice,
  parseDice,
} from "./dice";
import { substituteTokens } from "./formulas";

// Attack maths for the combat tools: turn an attack's formulas plus the
// situation (advantage, Great Weapon Master, buffs, a smite) into the
// rolls to make and the odds they carry.

export const ROLL_MODES = ["disadvantage", "normal", "advantage"];

// Advantage and disadvantage cancel out.
export const combineRollModes = (...modes) => {
  const hasAdvantage = modes.includes("advantage");
  const hasDisadvantage = modes.includes("disadvantage");
  if (hasAdvantage && !hasDisadvantage) return "advantage";
  if (hasDisadvantage && !hasAdvantage) return "disadvantage";
  return "normal";
};

// The mode the active conditions impose on attack rolls, and why:
// { forced: "advantage" | "disadvantage" | "normal" | null, reason }.
// "normal" means advantage and disadvantage are both present and cancel.
export const conditionRollMode = (effects) => {
  const advantageFrom = effects?.advantageFrom ?? [];
  const disadvantageFrom = effects?.disadvantageFrom ?? [];
  const hasAdvantage = Boolean(effects?.advantage);
  const hasDisadvantage = Boolean(effects?.disadvantage);

  if (!hasAdvantage && !hasDisadvantage) {
    return { forced: null, reason: "" };
  }

  const forced = combineRollModes(
    hasAdvantage ? "advantage" : "normal",
    hasDisadvantage ? "disadvantage" : "normal",
  );
  const from = (labels) => labels.join(", ") || "a condition";
  const reason =
    forced === "normal"
      ? `advantage (${from(advantageFrom)}) and disadvantage (${from(disadvantageFrom)}) cancel out`
      : forced === "advantage"
        ? `advantage from ${from(advantageFrom)}`
        : `disadvantage from ${from(disadvantageFrom)}`;

  return { forced, reason };
};

// Chance of each natural d20 face (index = face) for a roll mode.
const d20Chances = (mode) => {
  const chances = new Array(21).fill(0);
  for (let face = 1; face <= 20; face += 1) {
    if (mode === "advantage") {
      chances[face] = (2 * face - 1) / 400;
    } else if (mode === "disadvantage") {
      chances[face] = (41 - 2 * face) / 400;
    } else {
      chances[face] = 1 / 20;
    }
  }
  return chances;
};

const D20_BY_MODE = {
  normal: "1d20",
  advantage: "2d20kh1",
  disadvantage: "2d20kl1",
};

const GWM_ATTACK_PENALTY = 5;
const GWM_DAMAGE_BONUS = 10;

// How Great Weapon Fighting treats 1s and 2s on damage dice: the 2014
// rule rerolls them once, the 2024 rule counts them as 3s.
export const GWF_MODES = ["off", "reroll", "minimum"];

const applyGreatWeaponFighting = (parsed, mode) => {
  if (mode !== "reroll" && mode !== "minimum") {
    return parsed;
  }
  return {
    ...parsed,
    terms: parsed.terms.map((term) => {
      if (term.kind !== "dice") return term;
      return mode === "reroll"
        ? { ...term, rerollOnceBelow: 3 }
        : { ...term, minimum: 3 };
    }),
  };
};

const appendTerms = (parsed, extras) => ({
  ...parsed,
  terms: [...parsed.terms, ...extras],
});

const parseBonus = (bonus) => {
  const { terms, error } = parseDice(String(bonus.expression));
  if (error) return [];
  return terms.map((term) => ({ ...term, label: bonus.label ?? term.label }));
};

const flatTerm = (value, label) => ({
  kind: "flat",
  sign: value < 0 ? -1 : 1,
  value: Math.abs(value),
  label,
});

// Splits "1d20 + 3 + 3" into the d20 and everything added to it. Returns
// null when the formula isn't a single d20 plus modifiers.
const splitAttackFormula = (resolved) => {
  const { terms, error } = parseDice(resolved);
  if (error || terms.length === 0) return null;

  const [first, ...rest] = terms;
  if (
    first.kind !== "dice" ||
    first.sides !== 20 ||
    first.count !== 1 ||
    first.sign !== 1
  ) {
    return null;
  }
  return rest;
};

// options: {
//   attackFormula, damageFormula — may contain {TOKENS}
//   tokenValues
//   mode                 — "normal" | "advantage" | "disadvantage"
//   greatWeaponMaster    — −5 to hit, +10 damage
//   greatWeaponFighting  — "off" | "reroll" | "minimum"
//   attackBonuses        — [{ label, expression }]  e.g. Bless "1d4"
//   damageBonuses        — [{ label, expression }]  e.g. Divine Smite "2d8"
// }
//
// → { attack, damage } where either may be null (a save spell has no
// attack roll; a utility action has no damage).
//   attack: { bonus (parsed, without the d20), roll (parsed, with it),
//             avrae, modifierText }
//   damage: { roll, critRoll (parsed), avrae, avraeCrit }
export const buildAttack = ({
  attackFormula,
  damageFormula,
  tokenValues,
  mode = "normal",
  greatWeaponMaster = false,
  greatWeaponFighting = "off",
  attackBonuses = [],
  damageBonuses = [],
}) => {
  let attack = null;
  const resolvedAttack = substituteTokens(attackFormula ?? "", tokenValues);
  const attackModifiers = resolvedAttack
    ? splitAttackFormula(resolvedAttack)
    : null;

  if (attackModifiers) {
    const bonusTerms = [
      ...attackModifiers,
      ...(greatWeaponMaster
        ? [flatTerm(-GWM_ATTACK_PENALTY, "Great Weapon Master")]
        : []),
      ...attackBonuses.flatMap(parseBonus),
    ];
    const bonus = { terms: bonusTerms, error: null };
    const d20 = parseDice(D20_BY_MODE[mode] ?? D20_BY_MODE.normal).terms;
    const roll = { terms: [...d20, ...bonusTerms], error: null };
    const plain = { terms: [...parseDice("1d20").terms, ...bonusTerms] };
    const suffix =
      mode === "advantage" ? " adv" : mode === "disadvantage" ? " dis" : "";

    attack = {
      bonus,
      roll,
      avrae: `!roll ${formatDice(plain)}${suffix}`,
    };
  }

  let damage = null;
  const resolvedDamage = substituteTokens(damageFormula ?? "", tokenValues);
  const baseDamage = resolvedDamage ? parseDice(resolvedDamage) : null;

  if (baseDamage && !baseDamage.error) {
    const withBonuses = appendTerms(baseDamage, [
      ...(greatWeaponMaster
        ? [flatTerm(GWM_DAMAGE_BONUS, "Great Weapon Master")]
        : []),
      ...damageBonuses.flatMap(parseBonus),
    ]);
    const roll = applyGreatWeaponFighting(withBonuses, greatWeaponFighting);
    const critRoll = doubleDice(roll);

    damage = {
      roll,
      critRoll,
      avrae: `!roll ${formatDice(roll)}`,
      avraeCrit: `!roll ${formatDice(critRoll)}`,
    };
  }

  return { attack, damage };
};

// Chance to miss / hit / crit against an armour class. A natural 1 always
// misses and a natural 20 (or better than `critFrom`) always hits and crits.
export const attackOdds = ({
  bonus,
  mode = "normal",
  targetAc,
  critFrom = 20,
}) => {
  const bonusDistribution = diceDistribution(bonus) ?? new Map([[0, 1]]);
  const faces = d20Chances(mode);

  let hit = 0;
  let crit = 0;

  for (let face = 1; face <= 20; face += 1) {
    const chance = faces[face];
    if (face === 1) continue;
    if (face >= critFrom) {
      crit += chance;
      continue;
    }
    let lands = 0;
    for (const [value, valueChance] of bonusDistribution) {
      if (face + value >= targetAc) {
        lands += valueChance;
      }
    }
    hit += chance * lands;
  }

  return { hit, crit, miss: Math.max(0, 1 - hit - crit) };
};

// Average damage of one attack against an AC, counting misses as zero.
export const expectedDamage = ({ odds, damage }) => {
  if (!damage) return null;
  const normal = diceStats(damage.roll).average;
  const critical = diceStats(damage.critRoll).average;
  if (normal === null || critical === null) return null;
  return odds.hit * normal + odds.crit * critical;
};

// The flat part of an attack bonus as "+6", with any dice appended:
// "+1 + 1d4".
export const describeAttackBonus = (bonus) => {
  let flat = 0;
  const dice = [];
  for (const term of bonus.terms) {
    if (term.kind === "flat") {
      flat += term.sign * term.value;
    } else {
      dice.push(`${term.sign === -1 ? "−" : "+"} ${term.count}d${term.sides}`);
    }
  }
  const flatText = flat >= 0 ? `+${flat}` : `−${Math.abs(flat)}`;
  return [flatText, ...dice].join(" ");
};

// Divine Smite: 2d8 for a 1st-level slot, +1d8 per level above (5d8 cap),
// +1d8 against fiends and undead.
export const divineSmiteDice = (
  slotLevel,
  { versusFiendOrUndead = false } = {},
) => {
  if (!(slotLevel >= 1)) return null;
  const dice = Math.min(5, 1 + slotLevel) + (versusFiendOrUndead ? 1 : 0);
  return `${dice}d8`;
};
