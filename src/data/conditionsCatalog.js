import HasteIcon from "@/assets/actions/items/POT_Potion_of_Speed_Unfaded_Icon.png";
import LethargicIcon from "@/assets/actions/spells/Bane_Unfaded_Icon.webp";
import AuraIcon from "@/assets/popups/conditions/120px-Aura_of_Protection_Icon.webp.png";
import CurseIcon from "@/assets/popups/features/120px-Bestow_Curse_Debuff_Ability_Icon.webp.png";
import BlessIcon from "@/assets/actions/spells/Bless_Unfaded_Icon.webp";
import DivineFavorIcon from "@/assets/actions/spells/Divine_Favor_Unfaded_Icon.webp";
import HuntersMarkIcon from "@/assets/actions/spells/Hunters_Mark_Unfaded_Icon.webp";
import MagicWeaponIcon from "@/assets/actions/spells/Magic_Weapon_Unfaded_Icon.webp";
import VowOfEnmityIcon from "@/assets/actions/spells/Vow_of_Enmity_Unfaded_Icon.webp";
import ShieldIcon from "@/assets/actions/spells/Shield_spell_Unfaded_Icon.webp";
import SerasBenevolenceIcon from "@/assets/popups/spells/Bless_Icon.webp";

const evalEffect = (effect, context) =>
  typeof effect === "function" ? effect(context) : effect;

const evalText = (text, context) =>
  typeof text === "function" ? text(context) : text;

// A condition is anything temporary on the character: a spell effect, a
// potion, a boon, a curse. Fields:
//   permanent             always on, can't be removed
//   concentration         a spell being concentrated on — starting another
//                         one ends it
//   defaultDurationTurns  how long it lasts when applied from the picker
//                         (omit for "until removed")
//   group                 "standard" for the Player's Handbook conditions
//   levels                how many levels it stacks to (Exhaustion)
//   effects               what it changes, or a function of { level };
//                         read through the helpers below
//     acBonus, extraActions, savingThrowBonus, abilityScoreModifiers
//     attackBonusDice      dice added to every attack roll ("1d4")
//     attackBonus          flat bonus to weapon attack rolls
//     weaponDamageDice     dice added to weapon damage ("1d6")
//     weaponDamageBonus    flat bonus to weapon damage
//     attackAdvantage      attack rolls have advantage
//     speedMultiplier      speed is multiplied (Haste doubles it)
export const CONDITIONS = {
  hastened: {
    id: "hastened",
    title: "Hastened",
    subtitle: "Condition",
    icon: HasteIcon,
    text:
      "Creature has a +2 bonus to **Armour Class**, Advantage on Dexterity " +
      "**Saving Throws**, its **movement speed** is doubled, and it can take " +
      "one additional action per turn.\n\n" +
      "When the condition ends, the creature becomes **Lethargic**.",
    effects: {
      acBonus: 2,
      extraActions: 1,
      saveAdvantage: ["DEX"],
      speedMultiplier: 2,
    },
    onExpire: { condition: "lethargic", durationTurns: 1 },
  },
  lethargic: {
    id: "lethargic",
    title: "Lethargic",
    subtitle: "Condition",
    icon: LethargicIcon,
    text:
      "Drained from the rush of haste. The creature can't move or take " +
      "actions until the end of its next turn.",
    effects: {
      noActions: true,
      noMovement: true,
    },
    onExpire: null,
  },
  "aura-of-protection": {
    id: "aura-of-protection",
    title: "Aura of Protection",
    subtitle: "Paladin Aura",
    icon: AuraIcon,
    permanent: true,
    text: ({ modifiers }) =>
      "While conscious, you and friendly creatures within 10 ft. gain a " +
      `**+${Math.max(1, modifiers?.CHA ?? 0)}** bonus to all **Saving Throws** ` +
      "(your Charisma modifier, minimum +1).",
    effects: {
      savingThrowBonus: ({ modifiers }) => Math.max(1, modifiers?.CHA ?? 0),
    },
    onExpire: null,
  },
  bless: {
    id: "bless",
    title: "Bless",
    subtitle: "Spell · Concentration",
    icon: BlessIcon,
    concentration: true,
    defaultDurationTurns: 10,
    text:
      "Add **1d4** to every **attack roll** and **saving throw** you make. " +
      "Lasts 1 minute.",
    effects: { attackBonusDice: "1d4" },
    onExpire: null,
  },
  "divine-favor": {
    id: "divine-favor",
    title: "Divine Favor",
    subtitle: "Spell · Concentration",
    icon: DivineFavorIcon,
    concentration: true,
    defaultDurationTurns: 10,
    text:
      "Your weapon attacks deal an extra **1d4 radiant** damage on a hit. " +
      "Lasts 1 minute.",
    effects: { weaponDamageDice: "1d4" },
    onExpire: null,
  },
  "hunters-mark": {
    id: "hunters-mark",
    title: "Hunter's Mark",
    subtitle: "Spell · Concentration",
    icon: HuntersMarkIcon,
    concentration: true,
    text:
      "Your weapon attacks deal an extra **1d6** damage to the marked " +
      "creature. Lasts 1 hour.",
    effects: { weaponDamageDice: "1d6" },
    onExpire: null,
  },
  "magic-weapon": {
    id: "magic-weapon",
    title: "Magic Weapon",
    subtitle: "Spell · Concentration",
    icon: MagicWeaponIcon,
    concentration: true,
    text:
      "Your weapon is magical, with **+1** to **attack rolls** and " +
      "**damage rolls**. Lasts 1 hour.",
    effects: { attackBonus: 1, weaponDamageBonus: 1 },
    onExpire: null,
  },
  "vow-of-enmity": {
    id: "vow-of-enmity",
    title: "Vow of Enmity",
    subtitle: "Channel Divinity",
    icon: VowOfEnmityIcon,
    defaultDurationTurns: 10,
    text:
      "You have **Advantage** on **attack rolls** against your sworn " +
      "enemy. Lasts 1 minute, or until it drops to 0 hit points.",
    effects: { attackAdvantage: true },
    onExpire: null,
  },
  shield: {
    id: "shield",
    title: "Shield",
    subtitle: "Spell",
    icon: ShieldIcon,
    defaultDurationTurns: 1,
    text:
      "**+5** to **Armour Class** until the start of your next turn, " +
      "including against the triggering attack. Magic Missile can't hit you.",
    effects: { acBonus: 5 },
    onExpire: null,
  },
  "seras-benevolence": {
    id: "seras-benevolence",
    title: "Sera's Benevolence",
    subtitle: "Divine Blessing",
    icon: SerasBenevolenceIcon,
    text:
      "Sera's blessing infuses you with grace and lethal precision: " +
      "**+2 Strength** and **+2 Dexterity** while it lasts.",
    effects: { abilityScoreModifiers: { STR: 2, DEX: 2 } },
    onExpire: null,
  },
  "divine-punishment": {
    id: "divine-punishment",
    title: "Divine Punishment",
    subtitle: "Curse",
    icon: CurseIcon,
    text:
      "Rhea's wrath sears your spirit. Your **Charisma** score is reduced by " +
      "**5**, weakening every spell, save, and roll that draws on your " +
      "force of personality.",
    effects: {
      abilityScoreModifiers: { CHA: -5 },
    },
    onExpire: null,
  },
};

// The game's condition icons, from the BG3 wiki, saved as
// src/assets/conditions/<id>.webp. Baldur's Gate 3 has no Deafened, so
// it uses Silenced (the Silence spell deafens in 5e); Paralyzed uses
// Paralysed and Exhaustion uses Exhausted.
const iconId = (filePath) => filePath.match(/([^/]+)\.webp$/)[1];
const STANDARD_ICONS = Object.fromEntries(
  Object.entries(
    import.meta.glob("/src/assets/conditions/*.webp", {
      eager: true,
      import: "default",
    }),
  ).map(([filePath, url]) => [iconId(filePath), url]),
);

// The conditions of the Player's Handbook (2014), applied from the same
// picker. A tile shows initials if its icon is ever missing.
// Extra effect keys, read through the helpers below:
//   attackDisadvantage   your attack rolls have disadvantage
//   checkDisadvantage    your ability checks have disadvantage
//   saveAdvantage        ["DEX"] — advantage on those saving throws
//   saveDisadvantage     ["DEX"] or "all"
//   autoFailSaves        ["STR", "DEX"] — those saves fail outright
//   noActions            can't take actions, bonus actions or reactions
//   noMovement           speed 0
//   speedHalved          speed halved
const ATTACKED_WITH_ADVANTAGE = "Attack rolls against you have **Advantage**.";
const INCAPACITATED = "You are **Incapacitated**: no actions or reactions.";
const FAILS_STR_DEX =
  "You automatically fail **Strength** and **Dexterity** saving throws.";
const CRIT_IN_MELEE =
  "Any attack that hits you from within 5 ft. is a **critical hit**.";

const standard = (id, title, short, text, effects = {}) => ({
  id,
  title,
  subtitle: "Condition",
  short,
  icon: STANDARD_ICONS[id] ?? null,
  group: "standard",
  text,
  effects,
  onExpire: null,
});

export const STANDARD_CONDITIONS = {
  blinded: standard(
    "blinded",
    "Blinded",
    "Bl",
    "You can't see and fail any check that needs sight. Your **attack rolls** have **Disadvantage**; " +
      ATTACKED_WITH_ADVANTAGE,
    { attackDisadvantage: true },
  ),
  charmed: standard(
    "charmed",
    "Charmed",
    "Ch",
    "You can't attack the charmer or target it with harmful abilities or magic, " +
      "and it has **Advantage** on social checks against you.",
  ),
  deafened: standard(
    "deafened",
    "Deafened",
    "De",
    "You can't hear and fail any check that needs hearing.",
  ),
  frightened: standard(
    "frightened",
    "Frightened",
    "Fr",
    "While the source of your fear is in sight you have **Disadvantage** on " +
      "**ability checks** and **attack rolls**, and you can't willingly move closer to it.",
    { attackDisadvantage: true, checkDisadvantage: true },
  ),
  grappled: standard(
    "grappled",
    "Grappled",
    "Gr",
    "Your **speed** is **0**. It ends if the grappler is incapacitated or you are moved out of its reach.",
    { noMovement: true },
  ),
  incapacitated: standard(
    "incapacitated",
    "Incapacitated",
    "In",
    "You can't take **actions** or **reactions**.",
    { noActions: true },
  ),
  invisible: standard(
    "invisible",
    "Invisible",
    "Iv",
    "You can't be seen without magic or a special sense. Your **attack rolls** have " +
      "**Advantage**, and attack rolls against you have **Disadvantage**.",
    { attackAdvantage: true },
  ),
  paralyzed: standard(
    "paralyzed",
    "Paralyzed",
    "Pa",
    `${INCAPACITATED} You can't move or speak.\n\n${FAILS_STR_DEX} ${ATTACKED_WITH_ADVANTAGE} ${CRIT_IN_MELEE}`,
    { noActions: true, noMovement: true, autoFailSaves: ["STR", "DEX"] },
  ),
  petrified: standard(
    "petrified",
    "Petrified",
    "Pe",
    `Turned to stone. ${INCAPACITATED} You can't move or speak, and you resist all damage.\n\n` +
      `${FAILS_STR_DEX} ${ATTACKED_WITH_ADVANTAGE}`,
    { noActions: true, noMovement: true, autoFailSaves: ["STR", "DEX"] },
  ),
  poisoned: standard(
    "poisoned",
    "Poisoned",
    "Po",
    "You have **Disadvantage** on **attack rolls** and **ability checks**.",
    { attackDisadvantage: true, checkDisadvantage: true },
  ),
  prone: standard(
    "prone",
    "Prone",
    "Pr",
    "Your **attack rolls** have **Disadvantage**. Standing up costs half your movement. " +
      "Attacks against you have **Advantage** from within 5 ft. and **Disadvantage** from further away.",
    { attackDisadvantage: true },
  ),
  restrained: standard(
    "restrained",
    "Restrained",
    "Re",
    "Your **speed** is **0**. Your **attack rolls** and **Dexterity saving throws** have " +
      `**Disadvantage**. ${ATTACKED_WITH_ADVANTAGE}`,
    {
      noMovement: true,
      attackDisadvantage: true,
      saveDisadvantage: ["DEX"],
    },
  ),
  stunned: standard(
    "stunned",
    "Stunned",
    "St",
    `${INCAPACITATED} You can't move and can speak only falteringly.\n\n${FAILS_STR_DEX} ${ATTACKED_WITH_ADVANTAGE}`,
    { noActions: true, noMovement: true, autoFailSaves: ["STR", "DEX"] },
  ),
  unconscious: standard(
    "unconscious",
    "Unconscious",
    "Un",
    `${INCAPACITATED} You can't move or speak, drop what you hold and fall **Prone**.\n\n` +
      `${FAILS_STR_DEX} ${ATTACKED_WITH_ADVANTAGE} ${CRIT_IN_MELEE}`,
    { noActions: true, noMovement: true, autoFailSaves: ["STR", "DEX"] },
  ),
};

// Exhaustion stacks in six levels, each adding to the ones before.
export const EXHAUSTION_MAX_LEVEL = 6;

const EXHAUSTION_STEPS = [
  "**Disadvantage** on **ability checks**",
  "**Speed** halved",
  "**Disadvantage** on **attack rolls** and **saving throws**",
  "**Hit point maximum** halved (not applied to the health bar — adjust it by hand)",
  "**Speed** reduced to **0**",
  "**Death**",
];

const exhaustionEffects = ({ level = 1 } = {}) => ({
  checkDisadvantage: level >= 1,
  speedHalved: level >= 2,
  attackDisadvantage: level >= 3,
  saveDisadvantage: level >= 3 ? "all" : undefined,
  noMovement: level >= 5,
});

STANDARD_CONDITIONS.exhaustion = {
  ...standard("exhaustion", "Exhaustion", "Ex", "", {}),
  levels: EXHAUSTION_MAX_LEVEL,
  effects: exhaustionEffects,
  text: ({ level = 1 } = {}) =>
    `Level **${level}** of ${EXHAUSTION_MAX_LEVEL}:\n` +
    EXHAUSTION_STEPS.slice(0, level)
      .map((step) => `• ${step}`)
      .join("\n") +
    "\n\nA long rest with food and drink removes one level.",
};

Object.assign(CONDITIONS, STANDARD_CONDITIONS);

export const PERMANENT_CONDITION_IDS = Object.values(CONDITIONS)
  .filter((condition) => condition.permanent)
  .map((condition) => condition.id);

export const getCondition = (id) => CONDITIONS[id] ?? null;

// How many levels a stacking condition has (Exhaustion: 6), or null.
export const conditionLevels = (id) => CONDITIONS[id]?.levels ?? null;

export const clampConditionLevel = (id, level) => {
  const levels = conditionLevels(id);
  if (!levels) return undefined;
  const parsed = Math.floor(Number(level));
  return Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), levels) : 1;
};

export const resolveConditionText = (condition, context = {}) =>
  evalText(condition?.text, context);

// What an active entry ({ id, remainingTurns, level? }) does right now.
const effectsOf = (active) =>
  evalEffect(CONDITIONS[active?.id]?.effects, { level: active?.level }) ?? {};

// "Exhaustion 2" for a stacking condition, the title otherwise.
export const conditionLabel = (active) => {
  const condition = CONDITIONS[active?.id];
  if (!condition) return "";
  return condition.levels
    ? `${condition.title} ${active.level ?? 1}`
    : condition.title;
};

const sumStatic = (activeConditions, key) =>
  activeConditions.reduce((total, active) => {
    const value = effectsOf(active)[key];
    return total + (typeof value === "number" ? value : 0);
  }, 0);

export const sumAcBonus = (activeConditions) =>
  sumStatic(activeConditions, "acBonus");

export const sumExtraActions = (activeConditions) =>
  sumStatic(activeConditions, "extraActions");

export const getActiveSavingThrowSources = (activeConditions, context = {}) =>
  activeConditions
    .map((entry) => {
      const condition = CONDITIONS[entry.id];
      if (!condition) return null;
      return {
        title: condition.title,
        bonus: evalEffect(effectsOf(entry).savingThrowBonus, context),
      };
    })
    .filter(Boolean)
    .filter((row) => typeof row.bonus === "number" && row.bonus !== 0);

export const sumAbilityScoreModifiers = (activeConditions) => {
  const totals = { STR: 0, DEX: 0, CON: 0, INT: 0, WIS: 0, CHA: 0 };

  for (const active of activeConditions) {
    const mods = effectsOf(active).abilityScoreModifiers;

    if (!mods) {
      continue;
    }

    for (const [ability, delta] of Object.entries(mods)) {
      if (ability in totals && typeof delta === "number") {
        totals[ability] += delta;
      }
    }
  }

  return totals;
};

export const getActiveAbilityScoreSources = (activeConditions, ability) =>
  activeConditions
    .map((entry) => {
      const condition = CONDITIONS[entry.id];
      const delta = effectsOf(entry).abilityScoreModifiers?.[ability];

      if (typeof delta !== "number" || delta === 0) {
        return null;
      }

      return { title: condition.title, delta };
    })
    .filter(Boolean);

// Everything the active conditions add to attack and damage rolls, as
// labelled riders ready for buildAttack (see @/lib/combat).
//   advantage / disadvantage          — attack rolls are made that way
//   advantageFrom / disadvantageFrom  — the conditions responsible
export const collectRollEffects = (activeConditions) => {
  const result = {
    attackBonuses: [],
    weaponAttackBonuses: [],
    weaponDamageBonuses: [],
    advantage: false,
    disadvantage: false,
    advantageFrom: [],
    disadvantageFrom: [],
    concentratingOn: null,
  };

  for (const active of activeConditions) {
    const condition = CONDITIONS[active.id];
    if (!condition) continue;
    const effects = effectsOf(active);
    const label = condition.title;

    if (condition.concentration) {
      result.concentratingOn = condition;
    }
    if (typeof effects.attackBonusDice === "string") {
      result.attackBonuses.push({ label, expression: effects.attackBonusDice });
    }
    if (typeof effects.attackBonus === "number" && effects.attackBonus !== 0) {
      result.weaponAttackBonuses.push({
        label,
        expression: String(effects.attackBonus),
      });
    }
    if (typeof effects.weaponDamageDice === "string") {
      result.weaponDamageBonuses.push({
        label,
        expression: effects.weaponDamageDice,
      });
    }
    if (
      typeof effects.weaponDamageBonus === "number" &&
      effects.weaponDamageBonus !== 0
    ) {
      result.weaponDamageBonuses.push({
        label,
        expression: String(effects.weaponDamageBonus),
      });
    }
    if (effects.attackAdvantage) {
      result.advantage = true;
      result.advantageFrom.push(conditionLabel(active));
    }
    if (effects.attackDisadvantage) {
      result.disadvantage = true;
      result.disadvantageFrom.push(conditionLabel(active));
    }
  }

  return result;
};

const ABILITY_KEYS = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];

const appliesTo = (list, ability) =>
  list === "all" || (Array.isArray(list) && list.includes(ability));

// Per ability, the conditions that change its saving throws:
// { STR: { autoFail: [labels], disadvantage: [labels], advantage: [labels] }, … }
export const collectSaveEffects = (activeConditions) => {
  const result = Object.fromEntries(
    ABILITY_KEYS.map((ability) => [
      ability,
      { autoFail: [], disadvantage: [], advantage: [] },
    ]),
  );

  for (const active of activeConditions) {
    if (!CONDITIONS[active.id]) continue;
    const effects = effectsOf(active);
    const label = conditionLabel(active);

    for (const ability of ABILITY_KEYS) {
      if (appliesTo(effects.autoFailSaves, ability)) {
        result[ability].autoFail.push(label);
      }
      if (appliesTo(effects.saveDisadvantage, ability)) {
        result[ability].disadvantage.push(label);
      }
      if (appliesTo(effects.saveAdvantage, ability)) {
        result[ability].advantage.push(label);
      }
    }
  }

  return result;
};

// The conditions giving disadvantage on ability checks (and so skills).
export const collectCheckDisadvantage = (activeConditions) =>
  activeConditions
    .filter(
      (active) => CONDITIONS[active.id] && effectsOf(active).checkDisadvantage,
    )
    .map(conditionLabel);

// The conditions that stop the character acting (Stunned, Lethargic, …).
export const collectActionBlockers = (activeConditions) =>
  activeConditions
    .filter((active) => CONDITIONS[active.id] && effectsOf(active).noActions)
    .map(conditionLabel);

// Speed after conditions: 0 if anything stops movement, otherwise the
// sheet's speed multiplied (Haste) and halved (Exhaustion 2).
//   → { speed, sources: ["Hastened ×2", …] }
export const applySpeedEffects = (baseSpeed, activeConditions) => {
  const stopped = [];
  const sources = [];
  let speed = baseSpeed;

  for (const active of activeConditions) {
    if (!CONDITIONS[active.id]) continue;
    const effects = effectsOf(active);
    const label = conditionLabel(active);

    if (effects.noMovement) {
      stopped.push(label);
    }
    if (typeof effects.speedMultiplier === "number") {
      speed *= effects.speedMultiplier;
      sources.push(`${label} ×${effects.speedMultiplier}`);
    }
    if (effects.speedHalved) {
      speed /= 2;
      sources.push(`${label} ½`);
    }
  }

  if (stopped.length > 0) {
    return { speed: 0, sources: stopped.map((label) => `${label}: 0`) };
  }
  return { speed: Math.floor(speed), sources };
};
