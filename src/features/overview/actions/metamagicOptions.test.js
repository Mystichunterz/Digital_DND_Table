import { describe, expect, it } from "vitest";
import { METAMAGIC_OPTIONS, knownMetamagicOptions } from "./metamagicOptions";

describe("metamagic options", () => {
  it("shows only what the character has chosen, in catalog order", () => {
    const known = knownMetamagicOptions(["twinned-spell", "quickened-spell"]);
    expect(known.map((option) => option.name)).toEqual([
      "Quickened Spell",
      "Twinned Spell",
    ]);
    expect(knownMetamagicOptions([])).toEqual([]);
    expect(knownMetamagicOptions(undefined)).toEqual([]);
  });

  it("carries tabletop costs into the popup", () => {
    const byId = Object.fromEntries(
      METAMAGIC_OPTIONS.map((option) => [option.id, option]),
    );
    expect(byId["quickened-spell"].cost).toBe("Costs 2 sorcery points.");
    expect(byId["subtle-spell"].cost).toBe("Costs 1 sorcery point.");
    expect(byId["seeking-spell"].note).toMatch(/Tasha/);
  });

  it("gives every option an icon or initials to show", () => {
    for (const option of METAMAGIC_OPTIONS) {
      expect(option.icon || option.short).toBeTruthy();
    }
    expect(
      METAMAGIC_OPTIONS.find((option) => option.id === "transmuted-spell"),
    ).toMatchObject({ icon: null, short: "Tr" });
  });
});
