// Sorcerer Metamagic with tabletop wording and costs: eight options from
// the 2014 Player's Handbook and two from Tasha's Cauldron of Everything.
//
// `points` is the sorcery-point cost; Twinned Spell costs the spell's level
// instead (1 for a cantrip), which is `null` here.

export const METAMAGIC = [
  {
    id: "careful-spell",
    name: "Careful Spell",
    points: 1,
    summary:
      "When a spell forces other creatures to make a saving throw, choose up to your Charisma modifier of them (minimum one). They succeed automatically.",
  },
  {
    id: "distant-spell",
    name: "Distant Spell",
    points: 1,
    summary:
      "Double the range of a spell with a range of 5 feet or more, or give a touch spell a range of 30 feet.",
  },
  {
    id: "empowered-spell",
    name: "Empowered Spell",
    points: 1,
    summary:
      "Reroll up to your Charisma modifier of a spell's damage dice (minimum one); you must use the new rolls. Can be combined with another Metamagic option.",
  },
  {
    id: "extended-spell",
    name: "Extended Spell",
    points: 1,
    summary:
      "Double the duration of a spell that lasts 1 minute or longer, to a maximum of 24 hours.",
  },
  {
    id: "heightened-spell",
    name: "Heightened Spell",
    points: 3,
    summary:
      "One target of a spell that calls for a saving throw has disadvantage on its first save against it.",
  },
  {
    id: "quickened-spell",
    name: "Quickened Spell",
    points: 2,
    summary:
      "Cast a spell with a casting time of one action as a bonus action instead.",
  },
  {
    id: "subtle-spell",
    name: "Subtle Spell",
    points: 1,
    summary: "Cast a spell without its verbal or somatic components.",
  },
  {
    id: "twinned-spell",
    name: "Twinned Spell",
    points: null,
    summary:
      "A spell that targets only one creature and doesn't have a range of self also targets a second creature in range.",
  },
  {
    id: "seeking-spell",
    name: "Seeking Spell",
    points: 2,
    source: "Tasha's Cauldron of Everything",
    summary:
      "When a spell attack roll misses, reroll the d20; you must use the new roll. Can be combined with another Metamagic option.",
  },
  {
    id: "transmuted-spell",
    name: "Transmuted Spell",
    points: 1,
    source: "Tasha's Cauldron of Everything",
    summary:
      "Change a spell's acid, cold, fire, lightning, poison or thunder damage to another of those types.",
  },
];

export const METAMAGIC_IDS = METAMAGIC.map((option) => option.id);

export const getMetamagic = (id) =>
  METAMAGIC.find((option) => option.id === id) ?? null;

// Sorcery points to spend. Twinned Spell costs the spell's level, and 1
// for a cantrip.
export const metamagicCost = (option, spellLevel = 0) =>
  option?.points ?? Math.max(1, Math.floor(Number(spellLevel) || 0));

export const metamagicCostText = (option) =>
  option.points === null
    ? "Costs 1 sorcery point per level of the spell (1 for a cantrip)."
    : `Costs ${option.points} sorcery point${option.points === 1 ? "" : "s"}.`;

// How many new options a sorcerer level grants: two at 3rd, one more at
// 10th and at 17th.
const METAMAGIC_PICKS = { 3: 2, 10: 1, 17: 1 };

export const metamagicPicksAtLevel = (classId, classLevel) =>
  classId === "sorcerer" ? (METAMAGIC_PICKS[classLevel] ?? 0) : 0;

// How many options a sorcerer of this level knows in total.
export const metamagicKnownAtLevel = (sorcererLevel) =>
  Object.entries(METAMAGIC_PICKS).reduce(
    (total, [level, picks]) =>
      sorcererLevel >= Number(level) ? total + picks : total,
    0,
  );

export const metamagicOptionsFor = (known = []) =>
  METAMAGIC.filter((option) => !known.includes(option.id));
