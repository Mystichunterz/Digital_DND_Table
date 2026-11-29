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
//   effects               what it changes; read through the helpers below
//     acBonus, extraActions, savingThrowBonus, abilityScoreModifiers
//     attackBonusDice      dice added to every attack roll ("1d4")
//     attackBonus          flat bonus to weapon attack rolls
//     weaponDamageDice     dice added to weapon damage ("1d6")
//     weaponDamageBonus    flat bonus to weapon damage
//     attackAdvantage      attack rolls have advantage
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
      dexSaveAdv: true,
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

export const PERMANENT_CONDITION_IDS = Object.values(CONDITIONS)
  .filter((condition) => condition.permanent)
  .map((condition) => condition.id);

export const getCondition = (id) => CONDITIONS[id] ?? null;

export const resolveConditionText = (condition, context = {}) =>
  evalText(condition?.text, context);

const sumStatic = (activeConditions, key) =>
  activeConditions.reduce((total, active) => {
    const value = CONDITIONS[active.id]?.effects?.[key];
    return total + (typeof value === "number" ? value : 0);
  }, 0);

export const sumAcBonus = (activeConditions) =>
  sumStatic(activeConditions, "acBonus");

export const sumExtraActions = (activeConditions) =>
  sumStatic(activeConditions, "extraActions");

export const getActiveSavingThrowSources = (activeConditions, context = {}) =>
  activeConditions
    .map((entry) => CONDITIONS[entry.id])
    .filter(Boolean)
    .map((condition) => ({
      title: condition.title,
      bonus: evalEffect(condition.effects?.savingThrowBonus, context),
    }))
    .filter((row) => typeof row.bonus === "number" && row.bonus !== 0);

export const sumAbilityScoreModifiers = (activeConditions) => {
  const totals = { STR: 0, DEX: 0, CON: 0, INT: 0, WIS: 0, CHA: 0 };

  for (const active of activeConditions) {
    const mods = CONDITIONS[active.id]?.effects?.abilityScoreModifiers;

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
      const delta = condition?.effects?.abilityScoreModifiers?.[ability];

      if (typeof delta !== "number" || delta === 0) {
        return null;
      }

      return { title: condition.title, delta };
    })
    .filter(Boolean);

// Everything the active conditions add to attack and damage rolls, as
// labelled riders ready for buildAttack (see @/lib/combat).
export const collectRollEffects = (activeConditions) => {
  const result = {
    attackBonuses: [],
    weaponAttackBonuses: [],
    weaponDamageBonuses: [],
    advantage: false,
    concentratingOn: null,
  };

  for (const active of activeConditions) {
    const condition = CONDITIONS[active.id];
    if (!condition) continue;
    const effects = condition.effects ?? {};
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
    }
  }

  return result;
};
