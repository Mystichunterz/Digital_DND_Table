import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import CharacterSidebar from "./CharacterSidebar";
import ProficienciesPanel from "@/features/overview/ProficienciesPanel";
import SpellHoverPopup from "@/components/popups/SpellHoverPopup";
import { ACTIONS } from "@/data/actionsCatalog";
import { readSlice, resetCharacterStoreForTests } from "@/state/characterStore";
import { conditionsSlice } from "@/state/slices";
import { renderWithProviders, stubFetch } from "@/test/test-utils";

const exhaustionLevel = () =>
  readSlice(conditionsSlice).find((entry) => entry.id === "exhaustion")
    ?.level ?? null;

describe("conditions in the sidebar and Character panel", () => {
  beforeEach(() => {
    stubFetch(vi);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    resetCharacterStoreForTests();
  });

  it("offers the standard conditions in their own group", () => {
    resetCharacterStoreForTests();
    renderWithProviders(<CharacterSidebar />);

    fireEvent.click(screen.getByRole("button", { name: "+ Apply condition" }));
    const standard = screen.getByRole("list", { name: "Conditions" });
    expect(within(standard).getAllByRole("button")).toHaveLength(15);
    expect(
      screen.getByRole("list", { name: "Spells and effects" }),
    ).toBeTruthy();

    fireEvent.click(within(standard).getByRole("button", { name: /Prone/ }));
    expect(
      readSlice(conditionsSlice).some((entry) => entry.id === "prone"),
    ).toBe(true);
  });

  it("steps exhaustion up and down, removing it below level 1", () => {
    resetCharacterStoreForTests();
    renderWithProviders(<CharacterSidebar />);

    fireEvent.click(screen.getByRole("button", { name: "+ Apply condition" }));
    fireEvent.click(screen.getByRole("button", { name: /Exhaustion/ }));
    expect(exhaustionLevel()).toBe(1);
    expect(screen.getByText("Exhaustion 1")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Raise Exhaustion to level 2" }),
    );
    expect(exhaustionLevel()).toBe(2);

    fireEvent.click(
      screen.getByRole("button", { name: "Lower Exhaustion to level 1" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Lower Exhaustion to level 0" }),
    );
    expect(exhaustionLevel()).toBeNull();
  });

  it("shows speed, Hit Dice and saving throws as conditions leave them", () => {
    resetCharacterStoreForTests({
      document: {
        conditions: [{ id: "paralyzed" }, { id: "restrained" }],
        hitDice: { spent: { 10: 2 } },
      },
    });
    renderWithProviders(<ProficienciesPanel />);
    fireEvent.click(screen.getByRole("tab", { name: "Character" }));

    const speedRow = screen.getByText("Movement Speed").parentElement;
    expect(within(speedRow).getByText("0ft")).toBeTruthy();
    expect(
      within(speedRow).getByText("Paralyzed: 0, Restrained: 0"),
    ).toBeTruthy();

    const hitDiceRow = screen.getByText("Hit Dice").parentElement;
    expect(within(hitDiceRow).getByText("4d10 + 3d6")).toBeTruthy();
    expect(within(hitDiceRow).getByText("of 6d10 + 3d6")).toBeTruthy();

    const strength = screen.getByText("STR").parentElement;
    expect(strength.className).toMatch(/is-save-fail/);
    expect(within(strength).getByText("Fail")).toBeTruthy();
    const constitution = screen.getByText("CON").parentElement;
    expect(constitution.className).not.toMatch(/is-save-/);
  });

  it("flags skills while poisoned", () => {
    resetCharacterStoreForTests({
      document: { conditions: [{ id: "poisoned" }] },
    });
    renderWithProviders(<ProficienciesPanel />);

    const flags = screen.getAllByText("Dis");
    expect(flags).toHaveLength(18);
    expect(flags[0].title).toBe("Disadvantage on checks (Poisoned)");
  });

  it("calls a common action an action, not a 1st-level spell", () => {
    const mainAttack = ACTIONS.find((action) => action.id === "main-attack");
    // Popups render into the app's #root.
    const root = document.createElement("div");
    root.id = "root";
    document.body.appendChild(root);
    renderWithProviders(
      <SpellHoverPopup spell={mainAttack}>
        <button type="button">Main Attack</button>
      </SpellHoverPopup>,
    );

    fireEvent.mouseEnter(
      screen.getByRole("button", { name: "Main Attack" }).parentElement,
    );
    expect(root.querySelector(".popup-subtitle").textContent).toBe("Action");
    expect(screen.queryByText("Level 1 Spell")).toBeNull();
    cleanup();
    root.remove();
  });
});
