import { SPELL_SLOT_LEVELS } from "@/lib/rules/core";

// Every tracked per-turn / per-rest resource besides spell slots.
export const RESOURCE_KEYS = [
  "action",
  "bonus",
  "reaction",
  "channelOath",
  "favouredByGods",
  "divineSense",
  "layOnHands",
  "sorceryPoints",
  "seraSneakAttack",
];

const spellSlots = (counts) =>
  Object.fromEntries(
    SPELL_SLOT_LEVELS.map((level) => [level, counts[level - 1] ?? 0]),
  );

// Sariel's maximums as recorded on her sheet: two Divinity charges, four
// uses of Divine Sense, a 30-point Lay on Hands pool, three sorcery points
// and 3/3/3 spell slots (one 1st-level slot short of the multiclass table,
// courtesy of Rhea's Divine Punishment).
export const SARIEL_RESOURCE_MAX = {
  action: 1,
  bonus: 1,
  reaction: 1,
  channelOath: 2,
  favouredByGods: 1,
  divineSense: 4,
  layOnHands: 30,
  sorceryPoints: 3,
  seraSneakAttack: 3,
  spellSlots: spellSlots([3, 3, 3]),
};

// A new character starts with just the action economy; everything else is
// switched on from the resource config (or granted by level-ups).
export const BLANK_RESOURCE_MAX = {
  action: 1,
  bonus: 1,
  reaction: 1,
  channelOath: 0,
  favouredByGods: 0,
  divineSense: 0,
  layOnHands: 0,
  sorceryPoints: 0,
  seraSneakAttack: 0,
  spellSlots: spellSlots([]),
};
