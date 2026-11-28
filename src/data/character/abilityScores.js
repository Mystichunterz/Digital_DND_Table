import Strength_Icon from "@/assets/popups/attributes/Strength_Icon.png";
import Dexterity_Icon from "@/assets/popups/attributes/Dexterity_Icon.png";
import Constitution_Icon from "@/assets/popups/attributes/Constitution_Icon.png";
import Intelligence_Icon from "@/assets/popups/attributes/Intelligence_Icon.png";
import Wisdom_Icon from "@/assets/popups/attributes/Wisdom_Icon.png";
import Charisma_Icon from "@/assets/popups/attributes/Charisma_Icon.png";

// Static copy for the six abilities: icon, names and the hover-popup
// description. The numbers (score, modifier, saves, where the points come
// from) are derived from the character sheet — see CharacterStatsContext.
const abilityScoresData = [
  {
    icon: Strength_Icon,
    label: "STR",
    title: "Strength",
    description:
      "Muscles and physical power. Affects your effectiveness with melee weapons. Also determines how far you can jump and how much you can carry.",
  },
  {
    icon: Dexterity_Icon,
    label: "DEX",
    title: "Dexterity",
    description:
      "Agility, reflexes, and balance. Affects your effectiveness with ranged and **Finesse** weapons. Also affects your initiative and **Armour Class**.",
  },
  {
    icon: Constitution_Icon,
    label: "CON",
    title: "Constitution",
    description:
      "Stamina and physical endurance. Affects your **hit point** maximum.",
  },
  {
    icon: Intelligence_Icon,
    label: "INT",
    title: "Intelligence",
    description: "Memory and mental power. Improves spellcasting for wizards.",
  },
  {
    icon: Wisdom_Icon,
    label: "WIS",
    title: "Wisdom",
    description:
      "Senses and intuition. Improves spellcasting for clerics, druids, and rangers.",
  },
  {
    icon: Charisma_Icon,
    label: "CHA",
    title: "Charisma",
    description:
      "Force of personality. Improves spellcasting for bards, paladins, sorcerers and warlocks. Influences traders' prices.",
  },
];
export default abilityScoresData;
