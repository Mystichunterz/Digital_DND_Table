// 5e 2014 PHB / XGE class progression for Sariel's two classes.
// Structure:
//   CLASSES[classId]            — metadata (label, hit die, ASI levels, subclass)
//   SUBCLASSES[subclassId]      — features by class level + oath spells (Paladin)
//   CLASS_TABLES[classId][lvl]  — { features: [...], choices: [...] }
//
// Choice types consumed by the level-up wizard:
//   { type: "asi" }
//   { type: "fightingStyle" }
//   { type: "metamagic", count }
//   { type: "learnCantrip", count, fromList, alsoFromList? }
//   { type: "learnSpell",   count, fromList, alsoFromList?, maxSpellLevel }

// ─── Class metadata ────────────────────────────────────────────────
export const PALADIN = {
  id: "paladin",
  label: "Paladin",
  subclassLabel: "Oath of Vengeance",
  subclassId: "vengeance",
  hitDie: 10,
  hpAverage: 6,
  spellcasting: "prepared",
  castingAbility: "CHA",
  asiLevels: [4, 8, 12, 16, 19],
};

export const SORCERER = {
  id: "sorcerer",
  label: "Sorcerer",
  subclassLabel: "Divine Soul",
  subclassId: "divine-soul",
  hitDie: 6,
  hpAverage: 4,
  spellcasting: "known",
  castingAbility: "CHA",
  asiLevels: [4, 8, 12, 16, 19],
};

export const CLASSES = {
  paladin: PALADIN,
  sorcerer: SORCERER,
};

// ─── Sorcerer learning tables ──────────────────────────────────────
// Max spell level the Sorcerer can cast at each class level.
export const SORCERER_MAX_SPELL_LEVEL = {
  1: 1, 2: 1,
  3: 2, 4: 2,
  5: 3, 6: 3,
  7: 4, 8: 4,
  9: 5, 10: 5,
  11: 6, 12: 6,
  13: 7, 14: 7,
  15: 8, 16: 8,
  17: 9, 18: 9, 19: 9, 20: 9,
};

// Paladin max spell level by class level.
export const PALADIN_MAX_SPELL_LEVEL = {
  2: 1, 3: 1, 4: 1,
  5: 2, 6: 2, 7: 2, 8: 2,
  9: 3, 10: 3, 11: 3, 12: 3,
  13: 4, 14: 4, 15: 4, 16: 4,
  17: 5, 18: 5, 19: 5, 20: 5,
};

// ─── Subclasses ────────────────────────────────────────────────────
// Features keyed by the *class level* at which they unlock.
// `oathSpells` (Paladin only) lists the spells added to the prepared list at
// each new oath-spell level — they don't count against the prepared limit.
export const SUBCLASSES = {
  vengeance: {
    id: "vengeance",
    label: "Oath of Vengeance",
    classId: "paladin",
    features: {
      3: [
        {
          id: "vengeance-channel",
          title: "Channel Divinity: Oath of Vengeance",
          subclass: "Oath of Vengeance",
          text:
            "Gain two Channel Divinity options. Abjure Enemy (action: target Wis save or be frightened and have speed 0 for 1 min); Vow of Enmity (BA: 10-ft target, advantage on attacks against them for 1 min).",
        },
      ],
      7: [
        {
          id: "relentless-avenger",
          title: "Relentless Avenger",
          subclass: "Oath of Vengeance",
          text:
            "When you hit a creature with an opportunity attack, you can move up to half your speed immediately after the attack and as part of the same reaction. This movement doesn't provoke opportunity attacks.",
        },
      ],
      15: [
        {
          id: "soul-of-vengeance",
          title: "Soul of Vengeance",
          subclass: "Oath of Vengeance",
          text:
            "When a creature under your Vow of Enmity makes an attack, you can use your reaction to make a melee weapon attack against it if it is within range.",
        },
      ],
      20: [
        {
          id: "avenging-angel",
          title: "Avenging Angel",
          subclass: "Oath of Vengeance",
          text:
            "Action: assume the form of an angelic avenger for 1 hour. Gain a 60-ft fly speed and a frightened aura (Wis save DC 8 + prof + CHA, 30 ft). Once per long rest.",
        },
      ],
    },
    oathSpells: {
      3: ["bane", "hunters-mark"],
      5: ["hold-person", "misty-step"],
      9: ["haste", "protection-from-energy"],
      13: ["banishment", "dimension-door"],
      17: ["scrying", "hold-monster"],
    },
  },

  "divine-soul": {
    id: "divine-soul",
    label: "Divine Soul",
    classId: "sorcerer",
    features: {
      1: [
        {
          id: "divine-magic",
          title: "Divine Magic",
          subclass: "Divine Soul",
          text:
            "Choose an affinity (Good, Evil, Law, Chaos, or Neutrality). The associated spell is added to your spellbook and counts as a sorcerer spell. You can also choose spells from the cleric spell list when learning sorcerer spells.",
        },
        {
          id: "favored-by-the-gods",
          title: "Favored by the Gods",
          subclass: "Divine Soul",
          text:
            "When you fail a saving throw or miss with an attack roll, you can roll 2d4 and add it to the total. Once per short or long rest.",
        },
      ],
      6: [
        {
          id: "empowered-healing",
          title: "Empowered Healing",
          subclass: "Divine Soul",
          text:
            "When you or an ally within 5 ft rolls dice for healing from a spell, spend 1 SP to reroll any number of those dice once. Once per turn.",
        },
      ],
      14: [
        {
          id: "otherworldly-wings",
          title: "Otherworldly Wings",
          subclass: "Divine Soul",
          text:
            "Bonus action: manifest spectral wings, gaining a 30-ft fly speed until you dismiss them as a bonus action.",
        },
      ],
      18: [
        {
          id: "unearthly-recovery",
          title: "Unearthly Recovery",
          subclass: "Divine Soul",
          text:
            "Bonus action when you have fewer than half your hit points: regain a number of hit points equal to half your hit point maximum. Once per long rest.",
        },
      ],
    },
  },
};

// ─── Helpers for building level-up entries ─────────────────────────
const sorcererLearnSpellChoice = (newLevel) => {
  const maxSpellLevel = SORCERER_MAX_SPELL_LEVEL[newLevel] ?? 1;
  return {
    type: "learnSpell",
    count: 1,
    fromList: "sorcerer",
    alsoFromList: "cleric",
    maxSpellLevel,
  };
};

const sorcererLearnCantripChoice = () => ({
  type: "learnCantrip",
  count: 1,
  fromList: "sorcerer",
  alsoFromList: "cleric",
});

// ─── Paladin level table ───────────────────────────────────────────
const PALADIN_TABLE = {
  1: {
    features: [
      { id: "pal-divine-sense", title: "Divine Sense", text: "Action: detect celestials, fiends, undead within 60 ft. Uses = 1 + CHA mod per long rest." },
      { id: "pal-lay-on-hands", title: "Lay on Hands", text: "Pool of healing equal to 5 × Paladin level. Spend HP from the pool to heal touched creatures or end disease/poison." },
    ],
    choices: [],
  },
  2: {
    features: [
      { id: "pal-spellcasting", title: "Spellcasting", text: "You can cast Paladin spells. CHA is your spellcasting ability. Prepared caster." },
      { id: "pal-divine-smite", title: "Divine Smite", text: "When you hit with a melee weapon attack, expend a spell slot for +2d8 radiant damage (+1d8 per slot level above 1st, max 5d8). +1d8 vs. fiends/undead." },
      { id: "pal-slot-1st", title: "Spell Slots", text: "Gain 2× 1st-level spell slots." },
    ],
    choices: [{ type: "fightingStyle" }],
  },
  3: {
    features: [
      { id: "pal-divine-health", title: "Divine Health", text: "Immune to disease." },
      { id: "pal-sacred-oath", title: "Sacred Oath", text: "Sariel's oath is Vengeance — see below." },
      { id: "pal-slot-1st-3", title: "Spell Slots", text: "Now: 3× 1st-level slots." },
    ],
    choices: [],
  },
  4: { features: [], choices: [{ type: "asi" }] },
  5: {
    features: [
      { id: "pal-extra-attack", title: "Extra Attack", text: "Attack twice when you take the Attack action." },
      { id: "pal-slot-2nd", title: "Spell Slots", text: "Gain 2× 2nd-level slots. Now: 4× 1st, 2× 2nd." },
    ],
    choices: [],
  },
  6: {
    features: [
      { id: "pal-aura-protection", title: "Aura of Protection", text: "Within 10 ft, you and friendly creatures gain a bonus to all saves equal to your CHA modifier (min +1)." },
    ],
    choices: [],
  },
  7: { features: [], choices: [] },
  8: { features: [], choices: [{ type: "asi" }] },
  9: {
    features: [
      { id: "pal-slot-3rd", title: "Spell Slots", text: "Gain 2× 3rd-level slots. Now: 4× 1st, 3× 2nd, 2× 3rd." },
    ],
    choices: [],
  },
  10: {
    features: [
      { id: "pal-aura-courage", title: "Aura of Courage", text: "Within 10 ft, you and friendly creatures can't be frightened while you are conscious." },
    ],
    choices: [],
  },
  11: {
    features: [
      { id: "pal-improved-smite", title: "Improved Divine Smite", text: "On every melee weapon hit, deal an extra 1d8 radiant damage." },
      { id: "pal-slot-3rd-3", title: "Spell Slots", text: "Now: 4× 1st, 3× 2nd, 3× 3rd." },
    ],
    choices: [],
  },
  12: { features: [], choices: [{ type: "asi" }] },
  13: {
    features: [
      { id: "pal-slot-4th", title: "Spell Slots", text: "Gain 1× 4th-level slot." },
    ],
    choices: [],
  },
  14: {
    features: [
      { id: "pal-cleansing-touch", title: "Cleansing Touch", text: "Action: end one spell on yourself or a touched creature. Uses = CHA mod (min 1) per long rest." },
    ],
    choices: [],
  },
  15: { features: [], choices: [] },
  16: { features: [], choices: [{ type: "asi" }] },
  17: {
    features: [
      { id: "pal-slot-5th", title: "Spell Slots", text: "Gain 1× 5th-level slot." },
    ],
    choices: [],
  },
  18: {
    features: [
      { id: "pal-aura-30", title: "Aura Improvements", text: "Aura of Protection and Aura of Courage range increases to 30 ft." },
    ],
    choices: [],
  },
  19: { features: [], choices: [{ type: "asi" }] },
  20: { features: [], choices: [] },
};

// ─── Sorcerer level table ──────────────────────────────────────────
const SORCERER_TABLE = {
  1: {
    features: [
      { id: "sor-spellcasting", title: "Spellcasting", text: "You can cast Sorcerer spells. CHA is your spellcasting ability. Spells known caster." },
      { id: "sor-cantrips-4", title: "Cantrips Known", text: "Know 4 cantrips." },
      { id: "sor-spells-2", title: "Spells Known", text: "Know 2 spells of 1st level." },
      { id: "sor-slot-1st", title: "Spell Slots", text: "2× 1st-level slots." },
    ],
    choices: [],
  },
  2: {
    features: [
      { id: "sor-font-of-magic", title: "Font of Magic", text: "Sorcery points equal to your Sorcerer level. Convert SP ↔ spell slots (1→1st 2SP, 2nd 3SP, 3rd 5SP, 4th 6SP, 5th 7SP)." },
      { id: "sor-slot-1st-3", title: "Spell Slots", text: "Now: 3× 1st." },
    ],
    choices: [{ type: "learnSpell", count: 1, fromList: "sorcerer", alsoFromList: "cleric", maxSpellLevel: 1 }],
  },
  3: {
    features: [
      { id: "sor-slot-2nd", title: "Spell Slots", text: "Gain 2× 2nd-level slots. Now: 4× 1st, 2× 2nd." },
    ],
    choices: [{ type: "metamagic", count: 2 }, sorcererLearnSpellChoice(3)],
  },
  4: {
    features: [
      { id: "sor-cantrips-5", title: "Cantrips Known", text: "Know 5 cantrips." },
      { id: "sor-slot-2nd-3", title: "Spell Slots", text: "Now: 3× 2nd." },
    ],
    choices: [{ type: "asi" }, sorcererLearnCantripChoice(), sorcererLearnSpellChoice(4)],
  },
  5: {
    features: [
      { id: "sor-slot-3rd", title: "Spell Slots", text: "Gain 2× 3rd-level slots." },
    ],
    choices: [sorcererLearnSpellChoice(5)],
  },
  6: {
    features: [
      { id: "sor-slot-3rd-3", title: "Spell Slots", text: "Now: 3× 3rd." },
    ],
    choices: [sorcererLearnSpellChoice(6)],
  },
  7: {
    features: [
      { id: "sor-slot-4th", title: "Spell Slots", text: "Gain 1× 4th-level slot." },
    ],
    choices: [sorcererLearnSpellChoice(7)],
  },
  8: {
    features: [
      { id: "sor-slot-4th-2", title: "Spell Slots", text: "Now: 2× 4th." },
    ],
    choices: [{ type: "asi" }, sorcererLearnSpellChoice(8)],
  },
  9: {
    features: [
      { id: "sor-slot-5th", title: "Spell Slots", text: "Gain 1× 5th-level slot. Now: 3× 4th." },
    ],
    choices: [sorcererLearnSpellChoice(9)],
  },
  10: {
    features: [
      { id: "sor-cantrips-6", title: "Cantrips Known", text: "Know 6 cantrips." },
      { id: "sor-slot-5th-2", title: "Spell Slots", text: "Now: 2× 5th." },
    ],
    choices: [{ type: "metamagic", count: 1 }, sorcererLearnCantripChoice(), sorcererLearnSpellChoice(10)],
  },
  11: {
    features: [
      { id: "sor-slot-6th", title: "Spell Slots", text: "Gain 1× 6th-level slot." },
    ],
    choices: [sorcererLearnSpellChoice(11)],
  },
  12: { features: [], choices: [{ type: "asi" }, sorcererLearnSpellChoice(12)] },
  13: {
    features: [
      { id: "sor-slot-7th", title: "Spell Slots", text: "Gain 1× 7th-level slot." },
    ],
    choices: [sorcererLearnSpellChoice(13)],
  },
  14: { features: [], choices: [sorcererLearnSpellChoice(14)] },
  15: {
    features: [
      { id: "sor-slot-8th", title: "Spell Slots", text: "Gain 1× 8th-level slot." },
    ],
    choices: [sorcererLearnSpellChoice(15)],
  },
  16: { features: [], choices: [{ type: "asi" }, sorcererLearnSpellChoice(16)] },
  17: {
    features: [
      { id: "sor-slot-9th", title: "Spell Slots", text: "Gain 1× 9th-level slot." },
    ],
    choices: [{ type: "metamagic", count: 1 }, sorcererLearnSpellChoice(17)],
  },
  18: {
    features: [
      { id: "sor-slot-5th-3", title: "Spell Slots", text: "Now: 3× 5th." },
    ],
    choices: [sorcererLearnSpellChoice(18)],
  },
  19: { features: [], choices: [{ type: "asi" }, sorcererLearnSpellChoice(19)] },
  20: {
    features: [
      { id: "sor-restoration", title: "Sorcerous Restoration", text: "Regain 4 spent sorcery points whenever you finish a short rest." },
    ],
    choices: [sorcererLearnSpellChoice(20)],
  },
};

const CLASS_TABLES = {
  paladin: PALADIN_TABLE,
  sorcerer: SORCERER_TABLE,
};

// ─── Public API ────────────────────────────────────────────────────
// Returns the level-up entry for entering `newLevel` of `classId`,
// merging class table + subclass features + (Paladin only) oath spells.
export const getLevelUp = (classId, newLevel) => {
  const klass = CLASSES[classId];
  if (!klass) return null;
  const base = CLASS_TABLES[classId]?.[newLevel];
  if (!base) return null;

  const subclass = SUBCLASSES[klass.subclassId];
  const subFeatures = subclass?.features?.[newLevel] ?? [];

  let features = [...(base.features ?? []), ...subFeatures];

  // Oath spells: append a synthetic "feature" describing the new auto-prepared
  // spells for the player. They aren't picked — they're granted.
  if (subclass?.oathSpells?.[newLevel]) {
    const ids = subclass.oathSpells[newLevel];
    features = [
      ...features,
      {
        id: `oath-spells-${newLevel}`,
        title: "Oath Spells Expanded",
        subclass: subclass.label,
        text: `Add the following to your prepared list (always prepared, do not count against limit): ${ids.join(", ")}.`,
      },
    ];
  }

  return { features, choices: base.choices ?? [] };
};
