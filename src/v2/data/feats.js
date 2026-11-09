// 5e 2014 PHB feats. One-line summaries; effects abridged.
// Where a feat grants an ability score increase, the +1 is noted in `asi`.

export const FEATS = [
  {
    id: "actor",
    name: "Actor",
    summary: "+1 CHA. Advantage on Deception/Performance for impersonation; mimic sounds and voices.",
    asi: { CHA: 1 },
  },
  {
    id: "alert",
    name: "Alert",
    summary: "+5 initiative, can't be surprised, unseen attackers don't gain advantage on attacks against you.",
  },
  {
    id: "athlete",
    name: "Athlete",
    summary: "+1 STR or DEX. Stand from prone using 5 ft of movement; climbing doesn't cost extra; running long jump after 5 ft of movement.",
  },
  {
    id: "charger",
    name: "Charger",
    summary: "After a Dash, BA attack with +5 damage, or push 10 ft.",
  },
  {
    id: "crossbow-expert",
    name: "Crossbow Expert",
    summary: "Ignore loading on crossbows; no disadvantage in melee; BA hand-crossbow attack after a one-handed attack.",
  },
  {
    id: "defensive-duelist",
    name: "Defensive Duelist",
    summary: "Reaction with a finesse weapon: add proficiency bonus to AC against one attack.",
  },
  {
    id: "dual-wielder",
    name: "Dual Wielder",
    summary: "+1 AC when wielding two melee weapons. Two-weapon with non-light weapons. Draw/stow two weapons in one action.",
  },
  {
    id: "dungeon-delver",
    name: "Dungeon Delver",
    summary: "Advantage on Perception for hidden doors, advantage on saves vs. traps, resistance to trap damage. Search for traps at full speed.",
  },
  {
    id: "durable",
    name: "Durable",
    summary: "+1 CON. Min hit points regained on a Hit Die roll equals 2× CON modifier (min 2).",
    asi: { CON: 1 },
  },
  {
    id: "elemental-adept",
    name: "Elemental Adept",
    summary: "Spells of a chosen damage type ignore resistance and treat 1s on damage as 2s. Repeatable for different types.",
  },
  {
    id: "grappler",
    name: "Grappler",
    summary: "Advantage on attacks vs. creatures you grapple. Can attempt to pin a grappled creature (both restrained).",
  },
  {
    id: "great-weapon-master",
    name: "Great Weapon Master",
    summary: "Bonus attack on crit/kill with a melee weapon. Take −5 to hit for +10 damage with heavy weapons.",
  },
  {
    id: "healer",
    name: "Healer",
    summary: "Healer's kit stabilizes + 1 HP. Action: spend a use to restore 1d6 + 4 + level HP, once per short/long rest per creature.",
  },
  {
    id: "heavily-armored",
    name: "Heavily Armored",
    summary: "+1 STR. Gain proficiency with heavy armor (requires medium armor proficiency).",
    asi: { STR: 1 },
  },
  {
    id: "heavy-armor-master",
    name: "Heavy Armor Master",
    summary: "+1 STR. While wearing heavy armor, reduce non-magical bludgeoning/piercing/slashing damage by 3.",
    asi: { STR: 1 },
  },
  {
    id: "inspiring-leader",
    name: "Inspiring Leader",
    summary: "10-min speech: up to 6 friendly creatures within 30 ft each gain CHA mod + your level temp HP. Once per short/long rest.",
  },
  {
    id: "keen-mind",
    name: "Keen Mind",
    summary: "+1 INT. Always know which way is north and the time. Recall anything seen/heard in the past month.",
    asi: { INT: 1 },
  },
  {
    id: "lightly-armored",
    name: "Lightly Armored",
    summary: "+1 STR or DEX. Gain proficiency with light armor.",
  },
  {
    id: "linguist",
    name: "Linguist",
    summary: "+1 INT. Learn 3 languages. Devise ciphers others cannot read without an INT(Investigation) check vs. 8+INT+prof.",
    asi: { INT: 1 },
  },
  {
    id: "lucky",
    name: "Lucky",
    summary: "Three luck points per long rest to reroll an attack, save, ability check, or attack against you.",
  },
  {
    id: "mage-slayer",
    name: "Mage Slayer",
    summary: "Reaction attack vs. casters within 5 ft. Disadvantage on their concentration saves you cause. Advantage on saves vs. spells they cast.",
  },
  {
    id: "magic-initiate",
    name: "Magic Initiate",
    summary: "Pick a class. Learn 2 cantrips and one 1st-level spell from its list. Cast the spell once per long rest at lowest level.",
  },
  {
    id: "martial-adept",
    name: "Martial Adept",
    summary: "Learn 2 maneuvers from the Battle Master list. Gain one superiority die (d6), regained on short/long rest.",
  },
  {
    id: "medium-armor-master",
    name: "Medium Armor Master",
    summary: "Wearing medium armor doesn't impose disadvantage on Stealth. Add up to +3 DEX to AC (instead of +2).",
  },
  {
    id: "mobile",
    name: "Mobile",
    summary: "+10 ft speed. Dash through difficult terrain. Melee attack a creature this turn → no opportunity attack from it.",
  },
  {
    id: "moderately-armored",
    name: "Moderately Armored",
    summary: "+1 STR or DEX. Gain proficiency with medium armor and shields.",
  },
  {
    id: "mounted-combatant",
    name: "Mounted Combatant",
    summary: "Advantage on attacks against unmounted Smaller targets. Force attacks on mount to target you. Mount takes no damage on Dex save success, half on fail.",
  },
  {
    id: "observant",
    name: "Observant",
    summary: "+1 INT or WIS. Read lips. +5 to passive Perception and passive Investigation.",
  },
  {
    id: "polearm-master",
    name: "Polearm Master",
    summary: "BA butt-end attack (1d4 bludgeoning) with glaive/halberd/quarterstaff/spear. Opportunity attacks when enemies enter your reach.",
  },
  {
    id: "resilient-str",
    name: "Resilient (STR)",
    summary: "+1 STR. Gain proficiency in Strength saving throws.",
    asi: { STR: 1 },
  },
  {
    id: "resilient-dex",
    name: "Resilient (DEX)",
    summary: "+1 DEX. Gain proficiency in Dexterity saving throws.",
    asi: { DEX: 1 },
  },
  {
    id: "resilient-con",
    name: "Resilient (CON)",
    summary: "+1 CON. Gain proficiency in Constitution saving throws (huge for concentration).",
    asi: { CON: 1 },
  },
  {
    id: "resilient-int",
    name: "Resilient (INT)",
    summary: "+1 INT. Gain proficiency in Intelligence saving throws.",
    asi: { INT: 1 },
  },
  {
    id: "resilient-wis",
    name: "Resilient (WIS)",
    summary: "+1 WIS. Gain proficiency in Wisdom saving throws.",
    asi: { WIS: 1 },
  },
  {
    id: "resilient-cha",
    name: "Resilient (CHA)",
    summary: "+1 CHA. Gain proficiency in Charisma saving throws.",
    asi: { CHA: 1 },
  },
  {
    id: "ritual-caster",
    name: "Ritual Caster",
    summary: "Pick a class. Learn two 1st-level ritual spells. Add more rituals you find to your book.",
  },
  {
    id: "savage-attacker",
    name: "Savage Attacker",
    summary: "Once per turn, reroll the damage of a melee weapon attack and use either total.",
  },
  {
    id: "sentinel",
    name: "Sentinel",
    summary: "Opportunity hits reduce target speed to 0. Allies' attackers within 5 ft provoke. Attacks against allies provoke an opportunity attack on the attacker.",
  },
  {
    id: "sharpshooter",
    name: "Sharpshooter",
    summary: "Long-range attacks have no disadvantage. Ignore half/three-quarters cover. −5 to hit for +10 damage with ranged weapons.",
  },
  {
    id: "shield-master",
    name: "Shield Master",
    summary: "BA shove with a shield. +2 to Dex saves vs. effects you can see (target self only). Reaction: take no damage on a successful Dex save vs. half-damage effect.",
  },
  {
    id: "skilled",
    name: "Skilled",
    summary: "Gain proficiency in any combination of three skills or tools.",
  },
  {
    id: "skulker",
    name: "Skulker",
    summary: "Hide when lightly obscured. Missing with a ranged attack doesn't reveal you. Dim light doesn't impose disadvantage on Perception.",
  },
  {
    id: "spell-sniper",
    name: "Spell Sniper",
    summary: "Double the range of attack-roll spells. Ignore half/three-quarters cover. Learn one attack-roll cantrip from a list.",
  },
  {
    id: "tavern-brawler",
    name: "Tavern Brawler",
    summary: "+1 STR or CON. Proficient with improvised weapons. Unarmed strike d4. Grapple as BA after a hit.",
  },
  {
    id: "tough",
    name: "Tough",
    summary: "+2 max HP per character level (gained immediately and on each level-up).",
  },
  {
    id: "war-caster",
    name: "War Caster",
    summary: "Advantage on concentration saves. Cast a 1-action spell as an opportunity attack. Cast somatic spells with a weapon/shield in hand.",
  },
  {
    id: "weapon-master",
    name: "Weapon Master",
    summary: "+1 STR or DEX. Gain proficiency with four weapons of your choice.",
  },
];

export const getFeat = (id) => FEATS.find((feat) => feat.id === id) ?? null;
