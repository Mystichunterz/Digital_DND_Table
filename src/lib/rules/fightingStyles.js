// Fighting styles from the 2014 Player's Handbook, and the class level at
// which each martial class picks one.

export const FIGHTING_STYLES = [
  {
    id: "archery",
    name: "Archery",
    summary: "+2 to attack rolls you make with ranged weapons.",
    classes: ["fighter", "ranger"],
  },
  {
    id: "defense",
    name: "Defense",
    summary: "+1 to AC while you are wearing armour.",
    classes: ["fighter", "paladin", "ranger"],
  },
  {
    id: "dueling",
    name: "Dueling",
    summary:
      "+2 damage with a melee weapon held in one hand while you wield no other weapon.",
    classes: ["fighter", "paladin", "ranger"],
  },
  {
    id: "great-weapon-fighting",
    name: "Great Weapon Fighting",
    summary:
      "Reroll a 1 or 2 on a damage die of a melee weapon you hold in two hands; you must use the new roll.",
    classes: ["fighter", "paladin"],
  },
  {
    id: "protection",
    name: "Protection",
    summary:
      "While you carry a shield, use your reaction to give disadvantage to an attack against a creature within 5 feet of you.",
    classes: ["fighter", "paladin"],
  },
  {
    id: "two-weapon-fighting",
    name: "Two-Weapon Fighting",
    summary: "Add your ability modifier to the damage of your off-hand attack.",
    classes: ["fighter", "ranger"],
  },
];

export const FIGHTING_STYLE_IDS = FIGHTING_STYLES.map((style) => style.id);

export const getFightingStyle = (id) =>
  FIGHTING_STYLES.find((style) => style.id === id) ?? null;

// The class level that grants a fighting style.
const FIGHTING_STYLE_LEVEL = { fighter: 1, paladin: 2, ranger: 2 };

export const grantsFightingStyle = (classId, classLevel) =>
  FIGHTING_STYLE_LEVEL[classId] === classLevel;

// The styles a class may pick from, without the ones already known.
export const fightingStyleOptions = (classId, known = []) =>
  FIGHTING_STYLES.filter(
    (style) => style.classes.includes(classId) && !known.includes(style.id),
  );

// What a fighting style adds to one weapon attack. Only Archery and
// Dueling change the numbers; Defense is in armour class, Great Weapon
// Fighting is a combat setting, and Protection and Two-Weapon Fighting
// are played at the table.
//   attack   — { isWeapon, isRanged, isThrown }
//   wielding — { oneHandedMelee }: a one-handed melee weapon and no other
// → { attackBonuses, damageBonuses }, each [{ label, expression }]
export const fightingStyleBonuses = (
  styles = [],
  attack = {},
  wielding = {},
) => {
  const attackBonuses = [];
  const damageBonuses = [];

  if (!attack.isWeapon) {
    return { attackBonuses, damageBonuses };
  }
  // A thrown melee weapon (a javelin) is not a ranged weapon.
  if (styles.includes("archery") && attack.isRanged && !attack.isThrown) {
    attackBonuses.push({ label: "Archery", expression: "2" });
  }
  if (
    styles.includes("dueling") &&
    !attack.isRanged &&
    wielding.oneHandedMelee
  ) {
    damageBonuses.push({ label: "Dueling", expression: "2" });
  }

  return { attackBonuses, damageBonuses };
};
