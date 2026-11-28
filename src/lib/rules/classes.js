// Class catalog for the level-up flow: hit dice, spellcasting progression,
// saving throws and what each class level grants. Feature lists follow the
// 2014 Player's Handbook; tables at this table's house rules differ in
// places, which is why every derived number in the app stays editable.
//
// A feature is { name, text? }. Features without text are shown as a name
// only (the player has the book); the two classes this app was built
// around carry full descriptions.

const f = (name, text) => (text ? { name, text } : { name });

const STANDARD_ASI_LEVELS = [4, 8, 12, 16, 19];

const ASI = f(
  "Ability Score Improvement",
  "Increase one ability score by 2, or two ability scores by 1 (maximum 20) — or take a feat instead.",
);

export const CLASS_CATALOG = {
  barbarian: {
    id: "barbarian",
    name: "Barbarian",
    hitDie: 12,
    caster: "none",
    saves: ["STR", "CON"],
    subclassLevel: 3,
    subclassLabel: "Primal Path",
    asiLevels: STANDARD_ASI_LEVELS,
    features: {
      1: [f("Rage"), f("Unarmored Defense")],
      2: [f("Reckless Attack"), f("Danger Sense")],
      3: [f("Primal Path")],
      5: [f("Extra Attack"), f("Fast Movement")],
      6: [f("Path feature")],
      7: [f("Feral Instinct")],
      9: [f("Brutal Critical (1 die)")],
      10: [f("Path feature")],
      11: [f("Relentless Rage")],
      13: [f("Brutal Critical (2 dice)")],
      14: [f("Path feature")],
      15: [f("Persistent Rage")],
      17: [f("Brutal Critical (3 dice)")],
      18: [f("Indomitable Might")],
      20: [f("Primal Champion")],
    },
  },
  bard: {
    id: "bard",
    name: "Bard",
    hitDie: 8,
    caster: "full",
    castingAbility: "CHA",
    saves: ["DEX", "CHA"],
    subclassLevel: 3,
    subclassLabel: "Bard College",
    asiLevels: STANDARD_ASI_LEVELS,
    features: {
      1: [f("Spellcasting"), f("Bardic Inspiration (d6)")],
      2: [f("Jack of All Trades"), f("Song of Rest (d6)")],
      3: [f("Bard College"), f("Expertise")],
      5: [f("Bardic Inspiration (d8)"), f("Font of Inspiration")],
      6: [f("Countercharm"), f("College feature")],
      9: [f("Song of Rest (d8)")],
      10: [f("Bardic Inspiration (d10)"), f("Expertise"), f("Magical Secrets")],
      13: [f("Song of Rest (d10)")],
      14: [f("Magical Secrets"), f("College feature")],
      15: [f("Bardic Inspiration (d12)")],
      17: [f("Song of Rest (d12)")],
      18: [f("Magical Secrets")],
      20: [f("Superior Inspiration")],
    },
  },
  cleric: {
    id: "cleric",
    name: "Cleric",
    hitDie: 8,
    caster: "full",
    castingAbility: "WIS",
    saves: ["WIS", "CHA"],
    subclassLevel: 1,
    subclassLabel: "Divine Domain",
    asiLevels: STANDARD_ASI_LEVELS,
    features: {
      1: [f("Spellcasting"), f("Divine Domain")],
      2: [f("Channel Divinity (1/rest)"), f("Domain feature")],
      5: [f("Destroy Undead (CR 1/2)")],
      6: [f("Channel Divinity (2/rest)"), f("Domain feature")],
      8: [f("Destroy Undead (CR 1)"), f("Domain feature")],
      10: [f("Divine Intervention")],
      11: [f("Destroy Undead (CR 2)")],
      14: [f("Destroy Undead (CR 3)")],
      17: [f("Destroy Undead (CR 4)"), f("Domain feature")],
      18: [f("Channel Divinity (3/rest)")],
      20: [f("Divine Intervention improvement")],
    },
  },
  druid: {
    id: "druid",
    name: "Druid",
    hitDie: 8,
    caster: "full",
    castingAbility: "WIS",
    saves: ["INT", "WIS"],
    subclassLevel: 2,
    subclassLabel: "Druid Circle",
    asiLevels: STANDARD_ASI_LEVELS,
    features: {
      1: [f("Druidic"), f("Spellcasting")],
      2: [f("Wild Shape"), f("Druid Circle")],
      4: [f("Wild Shape improvement")],
      6: [f("Circle feature")],
      8: [f("Wild Shape improvement")],
      10: [f("Circle feature")],
      14: [f("Circle feature")],
      18: [f("Timeless Body"), f("Beast Spells")],
      20: [f("Archdruid")],
    },
  },
  fighter: {
    id: "fighter",
    name: "Fighter",
    hitDie: 10,
    caster: "none",
    saves: ["STR", "CON"],
    subclassLevel: 3,
    subclassLabel: "Martial Archetype",
    asiLevels: [4, 6, 8, 12, 14, 16, 19],
    features: {
      1: [f("Fighting Style"), f("Second Wind")],
      2: [f("Action Surge (one use)")],
      3: [f("Martial Archetype")],
      5: [f("Extra Attack")],
      7: [f("Archetype feature")],
      9: [f("Indomitable (one use)")],
      10: [f("Archetype feature")],
      11: [f("Extra Attack (2)")],
      13: [f("Indomitable (two uses)")],
      15: [f("Archetype feature")],
      17: [f("Action Surge (two uses)"), f("Indomitable (three uses)")],
      18: [f("Archetype feature")],
      20: [f("Extra Attack (3)")],
    },
  },
  monk: {
    id: "monk",
    name: "Monk",
    hitDie: 8,
    caster: "none",
    saves: ["STR", "DEX"],
    subclassLevel: 3,
    subclassLabel: "Monastic Tradition",
    asiLevels: STANDARD_ASI_LEVELS,
    features: {
      1: [f("Unarmored Defense"), f("Martial Arts")],
      2: [f("Ki"), f("Unarmored Movement")],
      3: [f("Monastic Tradition"), f("Deflect Missiles")],
      4: [f("Slow Fall")],
      5: [f("Extra Attack"), f("Stunning Strike")],
      6: [f("Ki-Empowered Strikes"), f("Tradition feature")],
      7: [f("Evasion"), f("Stillness of Mind")],
      9: [f("Unarmored Movement improvement")],
      10: [f("Purity of Body")],
      11: [f("Tradition feature")],
      13: [f("Tongue of the Sun and Moon")],
      14: [f("Diamond Soul")],
      15: [f("Timeless Body")],
      17: [f("Tradition feature")],
      18: [f("Empty Body")],
      20: [f("Perfect Self")],
    },
  },
  paladin: {
    id: "paladin",
    name: "Paladin",
    hitDie: 10,
    caster: "half",
    castingAbility: "CHA",
    preparesSpells: true,
    saves: ["WIS", "CHA"],
    subclassLevel: 3,
    subclassLabel: "Sacred Oath",
    asiLevels: STANDARD_ASI_LEVELS,
    features: {
      1: [
        f(
          "Divine Sense",
          "As an action, sense celestials, fiends and undead within 60 feet until the end of your next turn.",
        ),
        f(
          "Lay on Hands",
          "A pool of healing equal to 5 × your paladin level, restored on a long rest. Spend 5 points to cure a disease or neutralise a poison.",
        ),
      ],
      2: [
        f("Fighting Style", "Adopt a style of fighting as your speciality."),
        f(
          "Spellcasting",
          "Prepare paladin spells equal to your Charisma modifier + half your paladin level.",
        ),
        f(
          "Divine Smite",
          "When you hit with a melee weapon attack, expend a spell slot to deal 2d8 extra radiant damage, +1d8 per slot level above 1st (max 5d8), +1d8 against fiends and undead.",
        ),
      ],
      3: [
        f("Divine Health", "You are immune to disease."),
        f(
          "Sacred Oath",
          "Swear the oath that binds you as a paladin forever. Grants oath spells and Channel Divinity options.",
        ),
      ],
      5: [
        f(
          "Extra Attack",
          "Attack twice, instead of once, whenever you take the Attack action.",
        ),
      ],
      6: [
        f(
          "Aura of Protection",
          "You and friendly creatures within 10 feet add your Charisma modifier (minimum +1) to saving throws while you are conscious.",
        ),
      ],
      7: [f("Sacred Oath feature")],
      10: [
        f(
          "Aura of Courage",
          "You and friendly creatures within 10 feet can't be frightened while you are conscious.",
        ),
      ],
      11: [
        f(
          "Improved Divine Smite",
          "Every melee weapon hit deals an extra 1d8 radiant damage.",
        ),
      ],
      14: [
        f(
          "Cleansing Touch",
          "As an action, end one spell on yourself or a willing creature you touch. Uses equal to your Charisma modifier per long rest.",
        ),
      ],
      15: [f("Sacred Oath feature")],
      18: [
        f("Aura improvements", "The range of your auras increases to 30 feet."),
      ],
      20: [f("Sacred Oath feature")],
    },
    subclasses: {
      "Oath of Vengeance": {
        3: [
          f(
            "Oath Spells",
            "Bane and Hunter's Mark are always prepared. Later: Hold Person and Misty Step (5th), Haste and Protection from Energy (9th), Banishment and Dimension Door (13th), Hold Monster and Scrying (17th).",
          ),
          f(
            "Channel Divinity: Abjure Enemy",
            "One creature within 60 feet makes a Wisdom save or is frightened and its speed is 0 for 1 minute (speed halved on a success).",
          ),
          f(
            "Channel Divinity: Vow of Enmity",
            "As a bonus action, gain advantage on attack rolls against one creature within 10 feet for 1 minute.",
          ),
        ],
        5: [f("Oath Spells", "Hold Person and Misty Step.")],
        7: [
          f(
            "Relentless Avenger",
            "When you hit with an opportunity attack you can move up to half your speed as part of the same reaction, without provoking.",
          ),
        ],
        9: [f("Oath Spells", "Haste and Protection from Energy.")],
        13: [f("Oath Spells", "Banishment and Dimension Door.")],
        15: [
          f(
            "Soul of Vengeance",
            "When the target of your Vow of Enmity makes an attack, you can use your reaction to make a melee weapon attack against it.",
          ),
        ],
        17: [f("Oath Spells", "Hold Monster and Scrying.")],
        20: [
          f(
            "Avenging Angel",
            "For 1 hour, sprout wings (fly 60 feet) and emanate an aura of menace that frightens enemies within 30 feet. Once per long rest.",
          ),
        ],
      },
    },
  },
  ranger: {
    id: "ranger",
    name: "Ranger",
    hitDie: 10,
    caster: "half",
    castingAbility: "WIS",
    saves: ["STR", "DEX"],
    subclassLevel: 3,
    subclassLabel: "Ranger Archetype",
    asiLevels: STANDARD_ASI_LEVELS,
    features: {
      1: [f("Favored Enemy"), f("Natural Explorer")],
      2: [f("Fighting Style"), f("Spellcasting")],
      3: [f("Ranger Archetype"), f("Primeval Awareness")],
      5: [f("Extra Attack")],
      6: [f("Favored Enemy and Natural Explorer improvements")],
      7: [f("Archetype feature")],
      8: [f("Land's Stride")],
      10: [f("Natural Explorer improvement"), f("Hide in Plain Sight")],
      11: [f("Archetype feature")],
      14: [f("Favored Enemy improvement"), f("Vanish")],
      15: [f("Archetype feature")],
      18: [f("Feral Senses")],
      20: [f("Foe Slayer")],
    },
  },
  rogue: {
    id: "rogue",
    name: "Rogue",
    hitDie: 8,
    caster: "none",
    saves: ["DEX", "INT"],
    subclassLevel: 3,
    subclassLabel: "Roguish Archetype",
    asiLevels: [4, 8, 10, 12, 16, 19],
    features: {
      1: [f("Expertise"), f("Sneak Attack"), f("Thieves' Cant")],
      2: [f("Cunning Action")],
      3: [f("Roguish Archetype")],
      5: [f("Uncanny Dodge")],
      6: [f("Expertise")],
      7: [f("Evasion")],
      9: [f("Archetype feature")],
      11: [f("Reliable Talent")],
      13: [f("Archetype feature")],
      14: [f("Blindsense")],
      15: [f("Slippery Mind")],
      17: [f("Archetype feature")],
      18: [f("Elusive")],
      20: [f("Stroke of Luck")],
    },
  },
  sorcerer: {
    id: "sorcerer",
    name: "Sorcerer",
    hitDie: 6,
    caster: "full",
    castingAbility: "CHA",
    saves: ["CON", "CHA"],
    subclassLevel: 1,
    subclassLabel: "Sorcerous Origin",
    asiLevels: STANDARD_ASI_LEVELS,
    features: {
      1: [
        f(
          "Spellcasting",
          "You know four sorcerer cantrips and two 1st-level spells; Charisma is your spellcasting ability.",
        ),
        f("Sorcerous Origin", "Choose the source of your innate magic."),
      ],
      2: [
        f(
          "Font of Magic",
          "Gain sorcery points equal to your sorcerer level. Convert them to spell slots, or spell slots to points, as a bonus action.",
        ),
      ],
      3: [
        f(
          "Metamagic",
          "Choose two Metamagic options to twist your spells with sorcery points.",
        ),
      ],
      10: [f("Metamagic", "Choose one more Metamagic option.")],
      17: [f("Metamagic", "Choose one more Metamagic option.")],
      20: [
        f(
          "Sorcerous Restoration",
          "Regain 4 expended sorcery points whenever you finish a short rest.",
        ),
      ],
    },
    subclasses: {
      "Divine Soul": {
        1: [
          f(
            "Divine Magic",
            "You can learn spells from the cleric spell list as well as the sorcerer list, and gain one extra spell from your affinity.",
          ),
          f(
            "Favored by the Gods",
            "When you fail a saving throw or miss with an attack roll, roll 2d4 and add it to the total. Once per short or long rest.",
          ),
        ],
        6: [
          f(
            "Empowered Healing",
            "When you or an ally within 5 feet rolls dice to restore hit points with a spell, spend 1 sorcery point to reroll any number of those dice once.",
          ),
        ],
        14: [
          f(
            "Otherworldly Wings",
            "As a bonus action, manifest spectral wings that give you a flying speed of 30 feet.",
          ),
        ],
        18: [
          f(
            "Unearthly Recovery",
            "As a bonus action when below half your hit points, regain hit points equal to half your maximum. Once per long rest.",
          ),
        ],
      },
    },
  },
  warlock: {
    id: "warlock",
    name: "Warlock",
    hitDie: 8,
    caster: "pact",
    castingAbility: "CHA",
    saves: ["WIS", "CHA"],
    subclassLevel: 1,
    subclassLabel: "Otherworldly Patron",
    asiLevels: STANDARD_ASI_LEVELS,
    features: {
      1: [f("Otherworldly Patron"), f("Pact Magic")],
      2: [f("Eldritch Invocations")],
      3: [f("Pact Boon")],
      6: [f("Patron feature")],
      10: [f("Patron feature")],
      11: [f("Mystic Arcanum (6th level)")],
      13: [f("Mystic Arcanum (7th level)")],
      14: [f("Patron feature")],
      15: [f("Mystic Arcanum (8th level)")],
      17: [f("Mystic Arcanum (9th level)")],
      20: [f("Eldritch Master")],
    },
  },
  wizard: {
    id: "wizard",
    name: "Wizard",
    hitDie: 6,
    caster: "full",
    castingAbility: "INT",
    saves: ["INT", "WIS"],
    subclassLevel: 2,
    subclassLabel: "Arcane Tradition",
    asiLevels: STANDARD_ASI_LEVELS,
    features: {
      1: [f("Spellcasting"), f("Arcane Recovery")],
      2: [f("Arcane Tradition")],
      6: [f("Tradition feature")],
      10: [f("Tradition feature")],
      14: [f("Tradition feature")],
      18: [f("Spell Mastery")],
      20: [f("Signature Spells")],
    },
  },
};

export const CLASS_IDS = Object.keys(CLASS_CATALOG);

export const getClassDefinition = (classId) => CLASS_CATALOG[classId] ?? null;

// A class entry on a sheet may name a class this catalog doesn't know
// (homebrew). Fall back to a neutral d8 non-caster so the maths still runs.
export const resolveClass = (entry) => {
  const known = getClassDefinition(entry?.id);
  if (known) {
    return known;
  }
  return {
    id: entry?.id ?? "custom",
    name: entry?.name ?? "Custom class",
    hitDie: Number(entry?.hitDie) || 8,
    caster: entry?.caster ?? "none",
    castingAbility: entry?.castingAbility,
    saves: [],
    subclassLevel: 3,
    subclassLabel: "Subclass",
    asiLevels: STANDARD_ASI_LEVELS,
    features: {},
  };
};

export const isAsiLevel = (classId, classLevel) =>
  resolveClass({ id: classId }).asiLevels.includes(classLevel);

// Everything a class level grants, in display order:
// class features, subclass features, then the ASI if this is an ASI level.
export const featuresForClassLevel = (entry, classLevel) => {
  const definition = resolveClass(entry);
  const classFeatures = definition.features?.[classLevel] ?? [];
  const subclassFeatures =
    definition.subclasses?.[entry?.subclass]?.[classLevel] ?? [];
  // The generic "Sacred Oath feature" placeholder is noise once the real
  // subclass feature for that level is known.
  const visibleClassFeatures =
    subclassFeatures.length > 0
      ? classFeatures.filter((feature) => !/ feature$/i.test(feature.name))
      : classFeatures;

  return [
    ...visibleClassFeatures.map((feature) => ({
      ...feature,
      source: definition.name,
    })),
    ...subclassFeatures.map((feature) => ({
      ...feature,
      source: entry.subclass,
    })),
    ...(definition.asiLevels.includes(classLevel)
      ? [{ ...ASI, source: definition.name, isAsi: true }]
      : []),
  ];
};

// Class-level-dependent numbers that feed resource maximums.
export const sorceryPointsForLevel = (sorcererLevel) =>
  sorcererLevel >= 2 ? sorcererLevel : 0;

export const layOnHandsPoolForLevel = (paladinLevel) =>
  Math.max(0, paladinLevel) * 5;

export const sorcererCantripsKnown = (sorcererLevel) => {
  if (sorcererLevel <= 0) return 0;
  if (sorcererLevel >= 10) return 6;
  if (sorcererLevel >= 4) return 5;
  return 4;
};

const SORCERER_SPELLS_KNOWN = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15,
];

export const sorcererSpellsKnown = (sorcererLevel) =>
  sorcererLevel <= 0
    ? 0
    : SORCERER_SPELLS_KNOWN[Math.min(sorcererLevel, 20) - 1];
