// Sorcerer Metamagic options. PHB 2014 has 8; XGE adds 2 more.
// Sorcerer picks 2 at level 3, 1 more at level 10, 1 more at level 17.

export const METAMAGIC_OPTIONS = [
  {
    id: "careful",
    name: "Careful Spell",
    cost: "1 SP",
    summary:
      "When you cast a spell that forces other creatures to make a saving throw, choose a number of them up to your CHA modifier (min 1). They auto-succeed.",
  },
  {
    id: "distant",
    name: "Distant Spell",
    cost: "1 SP",
    summary:
      "Double the range of a spell with range 5 ft+, or give a touch spell a range of 30 ft.",
  },
  {
    id: "empowered",
    name: "Empowered Spell",
    cost: "1 SP",
    summary:
      "Reroll up to your CHA modifier (min 1) of the damage dice of a spell. Combine with other Metamagic.",
  },
  {
    id: "extended",
    name: "Extended Spell",
    cost: "1 SP",
    summary:
      "Double the duration of a spell with duration 1 minute or longer, up to 24 hours.",
  },
  {
    id: "heightened",
    name: "Heightened Spell",
    cost: "3 SP",
    summary:
      "One target of a spell that requires a saving throw has disadvantage on its first save against the spell.",
  },
  {
    id: "quickened",
    name: "Quickened Spell",
    cost: "2 SP",
    summary: "Cast a 1-action spell as a bonus action instead.",
  },
  {
    id: "subtle",
    name: "Subtle Spell",
    cost: "1 SP",
    summary: "Cast a spell without somatic or verbal components.",
  },
  {
    id: "twinned",
    name: "Twinned Spell",
    cost: "1 SP per spell level (cantrip = 1 SP)",
    summary:
      "A spell that targets only one creature and has no range of self can target a second creature within range.",
  },
  {
    id: "seeking",
    name: "Seeking Spell",
    cost: "2 SP",
    source: "XGE",
    summary:
      "When you make an attack roll for a spell and miss, you can reroll the d20.",
  },
  {
    id: "transmuted",
    name: "Transmuted Spell",
    cost: "1 SP",
    source: "XGE",
    summary:
      "Change the damage type of a spell to any of: acid, cold, fire, lightning, poison, or thunder.",
  },
];

export const getMetamagic = (id) =>
  METAMAGIC_OPTIONS.find((m) => m.id === id) ?? null;
