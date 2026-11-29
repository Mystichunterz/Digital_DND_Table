import { DEFAULT_CHARACTER_ID } from "@/api/characterState";
import { BLANK_RESOURCE_MAX } from "@/data/character/resources";
import { BLANK_SHEET } from "@/data/character/sheet";
import { abilityModifier } from "@/lib/rules/core";
import { CLASS_CATALOG } from "@/lib/rules/classes";
import { ruleResourcesForSheet, sanitizeSheet } from "@/lib/rules/sheet";

// The ability each class leans on, used as a new character's starred
// primary ability.
const PRIMARY_ABILITY = {
  barbarian: "STR",
  bard: "CHA",
  cleric: "WIS",
  druid: "WIS",
  fighter: "STR",
  monk: "DEX",
  paladin: "STR",
  ranger: "DEX",
  rogue: "DEX",
  sorcerer: "CHA",
  warlock: "CHA",
  wizard: "INT",
};

// A URL- and database-safe id for a new character, unique among `taken`.
export const characterIdFromName = (name, taken = []) => {
  const base =
    String(name ?? "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "character";

  const used = new Set([DEFAULT_CHARACTER_ID, ...taken]);
  if (!used.has(base)) {
    return base;
  }
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
};

// The saved state a brand-new 1st-level character starts with: a sheet,
// hit points from the class's hit die, and whatever resources the rules
// give that class at 1st level.
export const buildNewCharacterState = ({ name, classId }) => {
  const definition = CLASS_CATALOG[classId] ?? CLASS_CATALOG.fighter;

  const sheet = sanitizeSheet(
    {
      ...BLANK_SHEET,
      name: String(name ?? "").trim() || BLANK_SHEET.name,
      classes: [{ id: definition.id, level: 1, subclass: "" }],
      saveProficiencies: definition.saves,
      primaryAbility: PRIMARY_ABILITY[definition.id] ?? "STR",
    },
    BLANK_SHEET,
  );

  const maxHp = Math.max(
    1,
    definition.hitDie + abilityModifier(sheet.abilityScores.CON),
  );
  const rules = ruleResourcesForSheet(sheet);
  const resourceMax = {
    ...BLANK_RESOURCE_MAX,
    layOnHands: rules.layOnHands,
    sorceryPoints: rules.sorceryPoints,
    spellSlots: { ...rules.spellSlots },
  };

  return {
    sheet,
    health: {
      currentHp: maxHp,
      maxHp,
      tempHp: 0,
      adjustment: 5,
      deathSaves: { successes: 0, failures: 0 },
    },
    resourceMax,
    resources: { ...resourceMax, spellSlots: { ...resourceMax.spellSlots } },
  };
};
