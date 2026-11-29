import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import AttackCalculator from "./AttackCalculator";
import { SARIEL_SHEET } from "@/data/character/sheet";
import { resetCharacterStoreForTests } from "@/state/characterStore";
import {
  BUILT_IN_SEED,
  buildItemCatalog,
  wieldsOneHandedMelee,
} from "@/state/inventory";
import { renderWithProviders } from "@/test/test-utils";

const results = () => document.querySelector(".attack-results").textContent;

const inventoryWith = (equipped, extra = {}) => ({
  seed: BUILT_IN_SEED,
  quantities: { longsword: 1, spear: 1, shield: 1, javelin: 6 },
  equipped,
  custom: [],
  ...extra,
});

const gripOf = (inventory) =>
  wieldsOneHandedMelee(inventory, buildItemCatalog(inventory));

describe("the Dueling grip", () => {
  it("needs one hand on a melee weapon and no weapon in the other", () => {
    // A versatile longsword with the off hand free is held in two hands.
    expect(gripOf(inventoryWith({ mainHand: "longsword" }))).toBe(false);
    expect(
      gripOf(inventoryWith({ mainHand: "longsword", offHand: "shield" })),
    ).toBe(true);
    expect(
      gripOf(inventoryWith({ mainHand: "spear", offHand: "longsword" })),
    ).toBe(false);
    expect(gripOf(inventoryWith({}))).toBe(false);
  });

  it("never counts a two-handed weapon", () => {
    const greataxe = {
      id: "custom-greataxe",
      name: "Greataxe",
      category: "Weapons",
      slot: "mainHand",
      weapon: { dice: "1d12", ability: "STR" },
      properties: [{ title: "Two-Handed", text: "" }],
    };
    expect(
      gripOf(
        inventoryWith(
          { mainHand: "custom-greataxe", offHand: "shield" },
          {
            quantities: { "custom-greataxe": 1, shield: 1 },
            custom: [greataxe],
          },
        ),
      ),
    ).toBe(false);
  });
});

describe("fighting styles in the calculator", () => {
  afterEach(() => {
    cleanup();
    resetCharacterStoreForTests();
  });

  it("adds Dueling's +2 to a one-handed sword and board", () => {
    resetCharacterStoreForTests({
      document: {
        sheet: { ...SARIEL_SHEET, fightingStyles: ["dueling"] },
        inventory: inventoryWith({
          chest: "adamantine-plate",
          mainHand: "longsword",
          offHand: "shield",
        }),
        combatSettings: { greatWeaponFighting: "off" },
      },
    });
    renderWithProviders(<AttackCalculator />);

    const dueling = screen.getByRole("checkbox", { name: /^Dueling/ });
    expect(dueling.checked).toBe(true);
    // Main Attack's 1d10 + 3, plus 2: 10.5 on average.
    expect(results()).toContain("10.5");

    fireEvent.click(dueling);
    expect(results()).toContain("8.5");
  });

  it("offers Archery only for a ranged weapon", () => {
    resetCharacterStoreForTests({
      document: { sheet: { ...SARIEL_SHEET, fightingStyles: ["archery"] } },
    });
    renderWithProviders(<AttackCalculator />);

    expect(screen.queryByRole("checkbox", { name: /^Archery/ })).toBeNull();

    fireEvent.change(screen.getByRole("combobox", { name: /^Attack$/ }), {
      target: { value: "ranged-attack" },
    });
    expect(screen.getByRole("checkbox", { name: /^Archery/ }).checked).toBe(
      true,
    );
    expect(results()).toContain("+8");

    fireEvent.change(screen.getByRole("combobox", { name: /^Attack$/ }), {
      target: { value: "javelin" },
    });
    expect(screen.queryByRole("checkbox", { name: /^Archery/ })).toBeNull();
  });
});
