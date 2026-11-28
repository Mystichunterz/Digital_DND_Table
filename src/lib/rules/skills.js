// The 18 skills, grouped by governing ability in the order the
// Proficiencies panel lists them.
export const SKILL_GROUPS = [
  { ability: "STR", skills: ["Athletics"] },
  { ability: "DEX", skills: ["Acrobatics", "Stealth", "Sleight of Hand"] },
  {
    ability: "INT",
    skills: ["Investigation", "History", "Arcana", "Nature", "Religion"],
  },
  {
    ability: "WIS",
    skills: [
      "Animal Handling",
      "Insight",
      "Medicine",
      "Perception",
      "Survival",
    ],
  },
  {
    ability: "CHA",
    skills: ["Performance", "Deception", "Intimidation", "Persuasion"],
  },
];

export const SKILLS = SKILL_GROUPS.flatMap((group) =>
  group.skills.map((name) => ({ name, ability: group.ability })),
);

export const SKILL_NAMES = SKILLS.map((skill) => skill.name);

export const SKILL_ABILITY = Object.fromEntries(
  SKILLS.map((skill) => [skill.name, skill.ability]),
);
