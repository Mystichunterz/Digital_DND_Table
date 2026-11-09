// 5e 2014 PHB Fighting Style options. Paladin can pick one at level 2.

export const FIGHTING_STYLES = [
  {
    id: "defense",
    name: "Defense",
    summary: "While wearing armor, you gain a +1 bonus to AC.",
  },
  {
    id: "dueling",
    name: "Dueling",
    summary:
      "When wielding a melee weapon in one hand and no other weapons, you gain +2 damage with that weapon.",
  },
  {
    id: "great-weapon-fighting",
    name: "Great Weapon Fighting",
    summary:
      "When you roll a 1 or 2 on a damage die for a two-handed or versatile weapon you're wielding two-handed, reroll once.",
  },
  {
    id: "protection",
    name: "Protection",
    summary:
      "Requires a shield. Reaction: impose disadvantage on an attack roll against an ally within 5 ft.",
  },
];

export const getFightingStyle = (id) =>
  FIGHTING_STYLES.find((style) => style.id === id) ?? null;
