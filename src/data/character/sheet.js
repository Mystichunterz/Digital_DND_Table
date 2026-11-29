// Sariel's character sheet, transcribed from
// references/Sariel_Hewlett_Mystic__Character_Sheet_lvl9_updated.pdf.
// This is the seed for the built-in character; once the sheet is edited
// in the app (or a level is gained) the saved copy wins.
export const SARIEL_SHEET = {
  name: "Sariel Hewlett",
  race: "Wood Half-Elf",
  raceDescription:
    "Like their wood elf parent, these half-elves have a quickened stride and an eye for stealth. Yet many break away from isolation in Veraltia's forests to explore the rest of the Realm.",
  background: "Soldier",
  classes: [
    { id: "paladin", level: 6, subclass: "Oath of Vengeance" },
    { id: "sorcerer", level: 3, subclass: "Divine Soul" },
  ],
  abilityScores: { STR: 16, DEX: 14, CON: 12, INT: 8, WIS: 10, CHA: 14 },
  // Where a score comes from, shown in its hover popup. Scores without a
  // note read as a plain base value.
  abilityNotes: {
    CHA: ["**16** Base", "**-2** from Rhea's Divine Punishment"],
  },
  primaryAbility: "STR",
  saveProficiencies: ["WIS", "CHA"],
  skillProficiencies: [
    "Athletics",
    "Insight",
    "Perception",
    "Deception",
    "Intimidation",
    "Persuasion",
  ],
  skillExpertise: [],
  // The sheet records +3. By the book a 9th-level character has +4; clear
  // the override in the sheet editor to follow the rules instead.
  proficiencyBonusOverride: 3,
  armorClass: 18,
  speed: 35,
  initiativeBonus: 0,
  darkvision: 60,
  creatureType: "Humanoid",
  size: "Medium",
  proficiencies: {
    armour: ["Light Armour", "Medium Armour", "Heavy Armour", "Shields"],
    weapons: ["Simple Weapons", "Martial Weapons"],
    tools: ["Deck of Cards"],
  },
  feats: ["Great Weapon Master"],
  // Paladin 2 and Sorcerer 3, as recorded on the sheet.
  fightingStyles: ["great-weapon-fighting"],
  metamagic: ["quickened-spell", "twinned-spell"],
  tags: ["Humanoid", "Melee", "Frontline"],
  levelHistory: [],
};

// Starting point for a newly created character.
export const BLANK_SHEET = {
  name: "New Character",
  race: "",
  raceDescription: "",
  background: "",
  classes: [{ id: "fighter", level: 1, subclass: "" }],
  abilityScores: { STR: 10, DEX: 10, CON: 10, INT: 10, WIS: 10, CHA: 10 },
  abilityNotes: {},
  primaryAbility: "STR",
  saveProficiencies: ["STR", "CON"],
  skillProficiencies: [],
  skillExpertise: [],
  proficiencyBonusOverride: null,
  armorClass: 10,
  speed: 30,
  initiativeBonus: 0,
  darkvision: 0,
  creatureType: "Humanoid",
  size: "Medium",
  proficiencies: { armour: [], weapons: [], tools: [] },
  feats: [],
  fightingStyles: [],
  metamagic: [],
  tags: [],
  levelHistory: [],
};

// Flavour text for the class popups in the sidebar.
export const CLASS_BLURBS = {
  barbarian:
    "The strong embrace the wild that hides inside — keen instincts, primal physicality, and most of all, an unbridled, unquenchable rage.",
  bard: "You know music is more than a fancy — it is power. Through study and adventure, you have mastered song, speech, and the magic within.",
  cleric:
    "Clerics are representatives of the gods they worship, wielding potent divine magic for good or ill.",
  druid:
    "Druids channel the elemental forces of nature and share a deep kinship with animals. Mastery of Wild Shape allows them to transform into beasts.",
  fighter:
    "Fighters have mastered the art of combat, wielding weapons with unmatched skill and wearing armour like a second skin.",
  monk: "Channel your cosmic enlightenment by deftly dodging and efficiently disassembling your foes through stunning strikes and a whirlwind of martial art attacks.",
  paladin:
    "A promise made so deeply that it becomes divine in itself flows through a Paladin, burning bright enough to inspire allies and smite foes.",
  ranger:
    "Rangers are unrivalled scouts and trackers, honing a deep connection with nature in order to hunt their favoured prey.",
  rogue:
    "With stealth, skill, and uncanny reflexes, a rogue's versatility lets them get the upper hand in almost any situation.",
  sorcerer:
    "Sorcerers are natural spellcasters, drawing on inherent magic from a gift or bloodline.",
  warlock:
    "Bound by a pact to an all-powerful patron, warlocks trade their loyalty for supernatural abilities and unique magic.",
  wizard:
    "Wizards master the arcane by specialising in individual schools of magic, combining ancient spells with modern research.",
};

export const SUBCLASS_BLURBS = {
  "Oath of Vengeance":
    "You have set aside even your own purity to right wrongs and deliver justice to those who have committed the most grievous sins.",
  "Divine Soul":
    "Divine Soul sorcerers channel innate divine magic, blending sorcerous power with the cleric spell list and a destiny guarded by the gods.",
};
