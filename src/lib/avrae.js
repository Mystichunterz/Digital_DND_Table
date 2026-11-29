import { buildAttack, combineRollModes } from "./combat";
import { fightingStyleBonuses } from "./rules/fightingStyles";
import { doubleDice, formatDice, parseDice } from "./dice";
import { substituteTokens } from "./formulas";

const ROLL_KINDS = ["attack", "damage"];

const hasRoll = (action, kind) =>
  typeof action?.rolls?.[kind] === "string" && action.rolls[kind].trim() !== "";

// Which of an action's rolls a click asks for: its attack roll normally,
// its damage roll with Shift held (or when it has no attack roll at all).
// Returns null for an action with nothing to roll.
export const pickRollKind = (action, event) => {
  if (event?.shiftKey && hasRoll(action, "damage")) {
    return "damage";
  }

  for (const kind of ROLL_KINDS) {
    if (hasRoll(action, kind)) {
      return kind;
    }
  }

  return null;
};

// Weapon attacks add Strength and proficiency; spell attacks use
// {SPELL_ATK}. That is how the manifest tells them apart.
export const isWeaponAttackAction = (action) => {
  const attack = action?.rolls?.attack;
  return (
    typeof attack === "string" &&
    attack.includes("{STR}") &&
    attack.includes("{PROF}")
  );
};

export const isRangedAction = (action) =>
  Array.isArray(action?.mechanics) &&
  action.mechanics.some((mechanic) => mechanic.icon === "ranged");

// A thrown weapon makes a ranged attack but isn't a ranged weapon.
export const isThrownAction = (action) =>
  action?.id === "throw" || /\bthrown\b/i.test(action?.subtitle ?? "");

const unique = (labels) => [...new Set(labels)];

// Great Weapon Master and Great Weapon Fighting only apply in melee.
export const isMeleeWeaponAttackAction = (action) =>
  isWeaponAttackAction(action) && !isRangedAction(action);

// Builds the roll behind an action tile.
//
// options: {
//   tokenValues
//   gwm                  — the Great Weapon Master toggle is on
//   greatWeaponFighting  — "off" | "reroll" | "minimum"
//   mode                 — the player's advantage/disadvantage choice
//   effects              — collectRollEffects(activeConditions)
//   critical             — roll damage as a critical hit
//   fightingStyles       — the sheet's fighting style ids
//   wielding             — { oneHandedMelee } for Dueling
// }
//
// → null when the action has no such roll, otherwise
//   { command, roll, kind, mode, isRider, notes }
//     command — text for Discord (Avrae)
//     roll    — parsed dice for rolling locally (see @/lib/dice)
//     notes   — short labels for what was applied: ["GWM", "Bless", …]
export const buildActionRoll = (action, kind, options = {}) => {
  const formula = action?.rolls?.[kind];
  if (typeof formula !== "string" || formula.trim() === "") {
    return null;
  }

  const {
    tokenValues,
    gwm = false,
    greatWeaponFighting = "off",
    mode = "normal",
    effects,
    critical = false,
    fightingStyles = [],
    wielding = {},
  } = options;
  const trimmed = formula.trim();

  // Rider formulas (Bless, Hunter's Mark, …) start with "+" and are meant
  // to be pasted after an existing Discord roll line.
  if (trimmed.startsWith("+")) {
    const resolved = substituteTokens(trimmed, tokenValues);
    const parsed = parseDice(resolved);
    return {
      command: resolved,
      roll: parsed.error ? null : parsed,
      kind,
      mode: "normal",
      isRider: true,
      notes: [],
    };
  }

  const isWeapon = isWeaponAttackAction(action);
  const isMelee = isMeleeWeaponAttackAction(action);
  const useGwm = gwm && isMelee;
  const useGwf = isMelee ? greatWeaponFighting : "off";
  const rollMode = combineRollModes(
    mode,
    effects?.advantage ? "advantage" : "normal",
    effects?.disadvantage ? "disadvantage" : "normal",
  );
  // Which conditions set the mode, for the toast.
  const modeNotes = [
    ...(effects?.advantageFrom ?? []),
    ...(effects?.disadvantageFrom ?? []),
  ];
  const styleBonuses = fightingStyleBonuses(
    fightingStyles,
    {
      isWeapon,
      isRanged: isRangedAction(action),
      isThrown: isThrownAction(action),
    },
    wielding,
  );

  const attackBonuses = [
    ...(effects?.attackBonuses ?? []),
    ...(isWeapon ? (effects?.weaponAttackBonuses ?? []) : []),
    ...styleBonuses.attackBonuses,
  ];
  const damageBonuses = [
    ...(isWeapon ? (effects?.weaponDamageBonuses ?? []) : []),
    ...styleBonuses.damageBonuses,
  ];

  const built = buildAttack({
    attackFormula: kind === "attack" ? trimmed : "",
    damageFormula: kind === "damage" ? trimmed : "",
    tokenValues,
    mode: rollMode,
    greatWeaponMaster: useGwm,
    greatWeaponFighting: useGwf,
    attackBonuses,
    damageBonuses,
  });

  if (kind === "attack" && built.attack) {
    return {
      command: built.attack.avrae,
      roll: built.attack.roll,
      kind,
      mode: rollMode,
      isRider: false,
      notes: unique([
        ...(useGwm ? ["GWM"] : []),
        ...attackBonuses.map((bonus) => bonus.label),
        ...modeNotes,
      ]),
    };
  }

  if (kind === "damage" && built.damage) {
    return {
      command: critical ? built.damage.avraeCrit : built.damage.avrae,
      roll: critical ? built.damage.critRoll : built.damage.roll,
      kind,
      mode: "normal",
      isRider: false,
      critical,
      notes: unique([
        ...(critical ? ["Critical"] : []),
        ...(useGwm ? ["GWM"] : []),
        ...damageBonuses.map((bonus) => bonus.label),
      ]),
    };
  }

  // A formula the builder couldn't take apart (an attack that isn't a
  // single d20, say): pass it through as written.
  const resolved = substituteTokens(trimmed, tokenValues);
  const parsed = parseDice(resolved);
  const usable = parsed.error ? null : critical ? doubleDice(parsed) : parsed;
  return {
    command: `!roll ${usable ? formatDice(usable) : resolved}`,
    roll: usable,
    kind,
    mode: "normal",
    isRider: false,
    notes: critical ? ["Critical"] : [],
  };
};
