import { describe, expect, it } from "vitest";
import { deriveCharacter } from "@/lib/rules/sheet";
import { buildNewCharacterState, characterIdFromName } from "./newCharacter";

describe("characterIdFromName", () => {
  it("makes a database-safe id from the name", () => {
    expect(characterIdFromName("Borin Stonefist")).toBe("borin-stonefist");
    expect(characterIdFromName("  Zaël  d'Or!! ")).toBe("zae-l-d-or");
    expect(characterIdFromName("")).toBe("character");
  });

  it("never collides with the built-in character or an existing one", () => {
    expect(characterIdFromName("Default")).toBe("default-2");
    expect(characterIdFromName("Borin", ["borin", "borin-2"])).toBe("borin-3");
  });

  it("stays within the server's id limit", () => {
    const id = characterIdFromName("x".repeat(200));
    expect(id.length).toBeLessThanOrEqual(64);
    expect(id).toMatch(/^[a-z0-9-]+$/);
  });
});

describe("buildNewCharacterState", () => {
  it("starts a 1st-level character of the chosen class", () => {
    const state = buildNewCharacterState({ name: "Borin", classId: "cleric" });
    expect(state.sheet).toMatchObject({
      name: "Borin",
      classes: [{ id: "cleric", level: 1, subclass: "" }],
      saveProficiencies: ["WIS", "CHA"],
      primaryAbility: "WIS",
      proficiencyBonusOverride: null,
    });
    // d8 hit die, no Constitution bonus on a blank sheet.
    expect(state.health).toMatchObject({ currentHp: 8, maxHp: 8 });
    // A 1st-level full caster has two 1st-level slots.
    expect(state.resourceMax.spellSlots[1]).toBe(2);
    expect(state.resources).toEqual(state.resourceMax);

    const derived = deriveCharacter(state.sheet);
    expect(derived.proficiencyBonus).toBe(2);
    expect(derived.spellcastingAbility).toBe("WIS");
  });

  it("gives a non-caster no slots and just the action economy", () => {
    const state = buildNewCharacterState({
      name: "Krag",
      classId: "barbarian",
    });
    expect(state.health.maxHp).toBe(12);
    expect(Object.values(state.resourceMax.spellSlots)).toEqual(
      new Array(9).fill(0),
    );
    expect(state.resourceMax).toMatchObject({
      action: 1,
      bonus: 1,
      reaction: 1,
      channelOath: 0,
      layOnHands: 0,
    });
  });

  it("falls back to a fighter and a placeholder name", () => {
    const state = buildNewCharacterState({ name: "  ", classId: "jester" });
    expect(state.sheet.name).toBe("New Character");
    expect(state.sheet.classes[0].id).toBe("fighter");
  });
});
