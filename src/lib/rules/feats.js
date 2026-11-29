import { ABILITY_KEYS, ABILITY_NAMES, ASI_SCORE_CAP } from "./core";

// The 2014 Player's Handbook feats, as one-line summaries. Three kinds of
// feat change a number on the sheet, and those are marked so a level-up
// can apply them:
//   asi            — a fixed +1, e.g. { CHA: 1 }
//   asiChoice      — a +1 to one of the listed abilities, chosen on taking
//   saveProficiency — proficiency in saves of the chosen ability (Resilient)
//   hpPerLevel     — hit points per character level, back-dated (Tough)
// Everything else a feat does is for the player to apply at the table.

const STR_OR_DEX = ["STR", "DEX"];

export const FEATS = [
  {
    id: "actor",
    name: "Actor",
    summary:
      "+1 Charisma. Advantage on Deception and Performance checks to pass as someone else; mimic voices and sounds you have heard.",
    asi: { CHA: 1 },
  },
  {
    id: "alert",
    name: "Alert",
    summary:
      "+5 to initiative. You can't be surprised while conscious, and unseen attackers gain no advantage against you.",
  },
  {
    id: "athlete",
    name: "Athlete",
    summary:
      "+1 Strength or Dexterity. Stand from prone with 5 feet of movement; climbing costs no extra movement; running jumps need only a 5-foot start.",
    asiChoice: STR_OR_DEX,
  },
  {
    id: "charger",
    name: "Charger",
    summary:
      "After you Dash, make one melee attack or shove as a bonus action. If you moved 10 feet in a straight line: +5 damage, or push the target 10 feet.",
  },
  {
    id: "crossbow-expert",
    name: "Crossbow Expert",
    summary:
      "Ignore the loading property of crossbows; no disadvantage on ranged attacks within 5 feet; bonus-action hand crossbow attack after a one-handed weapon attack.",
  },
  {
    id: "defensive-duelist",
    name: "Defensive Duelist",
    summary:
      "Requires Dexterity 13. Reaction while wielding a finesse weapon: add your proficiency bonus to AC against one melee attack.",
  },
  {
    id: "dual-wielder",
    name: "Dual Wielder",
    summary:
      "+1 AC while wielding a melee weapon in each hand. Two-weapon fighting with weapons that aren't light. Draw or stow two weapons at once.",
  },
  {
    id: "dungeon-delver",
    name: "Dungeon Delver",
    summary:
      "Advantage on checks to find secret doors and on saves against traps; resistance to trap damage; search for traps at a normal pace.",
  },
  {
    id: "durable",
    name: "Durable",
    summary:
      "+1 Constitution. When you roll a Hit Die to regain hit points, the minimum you regain is twice your Constitution modifier (minimum 2).",
    asi: { CON: 1 },
  },
  {
    id: "elemental-adept",
    name: "Elemental Adept",
    summary:
      "Choose acid, cold, fire, lightning or thunder. Your spells ignore resistance to that type and treat any 1 on a damage die as a 2. Can be taken again for another type.",
    repeatable: true,
  },
  {
    id: "grappler",
    name: "Grappler",
    summary:
      "Requires Strength 13. Advantage on attacks against a creature you are grappling; you can try to pin it, restraining you both.",
  },
  {
    id: "great-weapon-master",
    name: "Great Weapon Master",
    summary:
      "On a critical hit or a kill with a melee weapon, make one melee attack as a bonus action. With a heavy weapon you can take −5 to hit for +10 damage.",
  },
  {
    id: "healer",
    name: "Healer",
    summary:
      "A healer's kit also restores 1 hit point when it stabilises. As an action, spend one use to restore 1d6 + 4 + the creature's Hit Dice in hit points, once per creature per rest.",
  },
  {
    id: "heavily-armored",
    name: "Heavily Armored",
    summary:
      "Requires medium armour proficiency. +1 Strength. Gain proficiency with heavy armour.",
    asi: { STR: 1 },
  },
  {
    id: "heavy-armor-master",
    name: "Heavy Armor Master",
    summary:
      "Requires heavy armour proficiency. +1 Strength. While wearing heavy armour, non-magical bludgeoning, piercing and slashing damage is reduced by 3.",
    asi: { STR: 1 },
  },
  {
    id: "inspiring-leader",
    name: "Inspiring Leader",
    summary:
      "Requires Charisma 13. Spend 10 minutes to give up to six creatures temporary hit points equal to your level + Charisma modifier, once each per rest.",
  },
  {
    id: "keen-mind",
    name: "Keen Mind",
    summary:
      "+1 Intelligence. Always know which way is north and the hours until sunrise or sunset; recall anything seen or heard in the past month.",
    asi: { INT: 1 },
  },
  {
    id: "lightly-armored",
    name: "Lightly Armored",
    summary: "+1 Strength or Dexterity. Gain proficiency with light armour.",
    asiChoice: STR_OR_DEX,
  },
  {
    id: "linguist",
    name: "Linguist",
    summary:
      "+1 Intelligence. Learn three languages. Write ciphers that others need an Intelligence check to read.",
    asi: { INT: 1 },
  },
  {
    id: "lucky",
    name: "Lucky",
    summary:
      "Three luck points per long rest. Spend one to roll an extra d20 for an attack, ability check or saving throw, or against an attack made on you.",
  },
  {
    id: "mage-slayer",
    name: "Mage Slayer",
    summary:
      "Reaction melee attack against a creature within 5 feet that casts a spell; your damage gives disadvantage on its concentration save; advantage on saves against spells cast within 5 feet.",
  },
  {
    id: "magic-initiate",
    name: "Magic Initiate",
    summary:
      "Choose a class. Learn two cantrips and one 1st-level spell from its list; cast the spell once per long rest at its lowest level.",
  },
  {
    id: "martial-adept",
    name: "Martial Adept",
    summary:
      "Learn two Battle Master manoeuvres and gain one d6 superiority die, regained on a short or long rest.",
  },
  {
    id: "medium-armor-master",
    name: "Medium Armor Master",
    summary:
      "Requires medium armour proficiency. Medium armour no longer gives disadvantage on Stealth, and adds up to +3 from Dexterity instead of +2.",
  },
  {
    id: "mobile",
    name: "Mobile",
    summary:
      "+10 feet of speed. Difficult terrain doesn't slow your Dash. A creature you make a melee attack against can't make opportunity attacks against you this turn.",
  },
  {
    id: "moderately-armored",
    name: "Moderately Armored",
    summary:
      "Requires light armour proficiency. +1 Strength or Dexterity. Gain proficiency with medium armour and shields.",
    asiChoice: STR_OR_DEX,
  },
  {
    id: "mounted-combatant",
    name: "Mounted Combatant",
    summary:
      "While mounted: advantage on melee attacks against unmounted creatures smaller than your mount; redirect attacks on your mount to yourself; your mount takes no damage on a successful Dexterity save and half on a failure.",
  },
  {
    id: "observant",
    name: "Observant",
    summary:
      "+1 Intelligence or Wisdom. Read lips. +5 to passive Perception and passive Investigation.",
    asiChoice: ["INT", "WIS"],
  },
  {
    id: "polearm-master",
    name: "Polearm Master",
    summary:
      "Bonus-action 1d4 attack with the butt of a glaive, halberd, quarterstaff or spear. Creatures provoke an opportunity attack when they enter your reach.",
  },
  {
    id: "resilient",
    name: "Resilient",
    summary:
      "+1 to one ability of your choice, and proficiency in saving throws with that ability.",
    asiChoice: ABILITY_KEYS,
    saveProficiency: true,
  },
  {
    id: "ritual-caster",
    name: "Ritual Caster",
    summary:
      "Requires Intelligence or Wisdom 13. Choose a class and gain a ritual book with two of its 1st-level rituals; add more rituals as you find them.",
  },
  {
    id: "savage-attacker",
    name: "Savage Attacker",
    summary:
      "Once per turn, reroll a melee weapon attack's damage dice and use either total.",
  },
  {
    id: "sentinel",
    name: "Sentinel",
    summary:
      "Your opportunity attacks reduce the target's speed to 0 and ignore Disengage. When a creature within 5 feet attacks someone else, make a melee attack against it as a reaction.",
  },
  {
    id: "sharpshooter",
    name: "Sharpshooter",
    summary:
      "No disadvantage at long range; ranged attacks ignore half and three-quarters cover. With a ranged weapon you can take −5 to hit for +10 damage.",
  },
  {
    id: "shield-master",
    name: "Shield Master",
    summary:
      "Shove with your shield as a bonus action after attacking. Add the shield's AC bonus to Dexterity saves against effects that target only you; take no damage on a successful save for half.",
  },
  {
    id: "skilled",
    name: "Skilled",
    summary: "Gain proficiency in any combination of three skills or tools.",
  },
  {
    id: "skulker",
    name: "Skulker",
    summary:
      "Requires Dexterity 13. Hide when only lightly obscured; a missed ranged attack doesn't reveal you; dim light gives no disadvantage on Perception.",
  },
  {
    id: "spell-sniper",
    name: "Spell Sniper",
    summary:
      "Double the range of spells that need an attack roll; they ignore half and three-quarters cover. Learn one attack-roll cantrip.",
  },
  {
    id: "tavern-brawler",
    name: "Tavern Brawler",
    summary:
      "+1 Strength or Constitution. Proficiency with improvised weapons; unarmed strikes deal 1d4; grapple as a bonus action after hitting with either.",
    asiChoice: ["STR", "CON"],
  },
  {
    id: "tough",
    name: "Tough",
    summary:
      "Your hit point maximum goes up by 2 for every level you have, and by 2 again each time you gain a level.",
    hpPerLevel: 2,
  },
  {
    id: "war-caster",
    name: "War Caster",
    summary:
      "Advantage on concentration saves. Perform somatic components with weapons or a shield in hand. Cast a one-action spell in place of an opportunity attack.",
  },
  {
    id: "weapon-master",
    name: "Weapon Master",
    summary:
      "+1 Strength or Dexterity. Gain proficiency with four weapons of your choice.",
    asiChoice: STR_OR_DEX,
  },
];

const normalise = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

// "Resilient (Constitution)" is still Resilient.
const withoutDetail = (name) => normalise(name).replace(/\s*\(.*\)\s*$/, "");

// Finds a catalog feat by id or by the name on a sheet. Returns null for a
// feat this catalog doesn't know (homebrew, another book).
export const findFeat = (nameOrId) => {
  const wanted = withoutDetail(nameOrId);
  if (!wanted) {
    return null;
  }
  return (
    FEATS.find(
      (feat) => feat.id === wanted || normalise(feat.name) === wanted,
    ) ?? null
  );
};

// The abilities a feat can raise: one fixed, several to choose from, or none.
export const featAbilityOptions = (feat) => {
  if (feat?.asi) {
    return Object.keys(feat.asi);
  }
  return feat?.asiChoice ?? [];
};

export const featNeedsAbilityChoice = (feat) => Boolean(feat?.asiChoice);

// The name that goes on the sheet. A feat tied to an ability says which.
export const featDisplayName = (feat, ability) =>
  feat.saveProficiency && ABILITY_NAMES[ability]
    ? `${feat.name} (${ABILITY_NAMES[ability]})`
    : feat.name;

// What taking a feat does to the sheet's numbers.
//   request: { name, ability? }
//   sheet:   the sheet before the feat
// Returns { name, feat, asi, saveProficiency, hpPerLevel, isCapped, problem }.
// `feat` is null for a feat outside the catalog, which changes nothing.
export const resolveFeat = (request, sheet) => {
  const typedName = String(request?.name ?? "").trim();
  const feat = findFeat(typedName);

  const result = {
    name: typedName,
    feat,
    asi: {},
    saveProficiency: null,
    hpPerLevel: 0,
    isCapped: false,
    problem: null,
  };

  if (!feat) {
    return result;
  }

  const ability = feat.asi ? Object.keys(feat.asi)[0] : request?.ability;
  result.name = featDisplayName(feat, ability);
  result.hpPerLevel = feat.hpPerLevel ?? 0;

  const alreadyTaken = (sheet.feats ?? []).some(
    (name) => findFeat(name)?.id === feat.id,
  );
  if (alreadyTaken && !feat.repeatable) {
    result.problem = `${feat.name} is already on the sheet.`;
    return result;
  }

  if (feat.asiChoice && !feat.asiChoice.includes(ability)) {
    result.problem = `Choose the ability ${feat.name} raises.`;
    return result;
  }

  if (ability) {
    // A feat's +1 stops at 20 like any other increase.
    if ((sheet.abilityScores?.[ability] ?? 0) < ASI_SCORE_CAP) {
      result.asi = { [ability]: 1 };
    } else {
      result.isCapped = true;
    }
    if (
      feat.saveProficiency &&
      !(sheet.saveProficiencies ?? []).includes(ability)
    ) {
      result.saveProficiency = ability;
    }
  }

  return result;
};

// Hit points every level grants because of feats already on the sheet.
export const hitPointsPerLevelFromFeats = (featNames) =>
  (featNames ?? []).reduce(
    (total, name) => total + (findFeat(name)?.hpPerLevel ?? 0),
    0,
  );
