import { describe, expect, it } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import SheetControls from "./SheetControls";
import { readSlice } from "@/state/characterStore";
import { healthSlice, resourceMaxSlice, sheetSlice } from "@/state/slices";
import { preparedLimitsSlice } from "@/features/overview/actions/slices";
import { renderWithProviders } from "@/test/test-utils";

const openLevelUp = async () => {
  renderWithProviders(<SheetControls />);
  fireEvent.click(screen.getByRole("button", { name: /^Level Up$/ }));
  // The dialog is lazy-loaded.
  return screen.findByRole("dialog", { name: /^Level Up$/ });
};

describe("Level Up — smoke", () => {
  it("levels the first class with average hit points", async () => {
    const dialog = await openLevelUp();
    expect(within(dialog).getByText(/level 9 → 10/)).toBeTruthy();
    expect(within(dialog).getByText("Relentless Avenger")).toBeTruthy();

    fireEvent.click(
      within(dialog).getByRole("button", { name: /Level up to 10/ }),
    );

    expect(
      await screen.findByRole("dialog", { name: /Level 10 reached/ }),
    ).toBeTruthy();
    expect(readSlice(sheetSlice).classes[0]).toMatchObject({
      id: "paladin",
      level: 7,
    });
    // d10 average (6) + Constitution (1); Lay on Hands grows by 5.
    expect(readSlice(healthSlice)).toMatchObject({ currentHp: 68, maxHp: 68 });
    expect(readSlice(resourceMaxSlice).layOnHands).toBe(35);
    expect(readSlice(sheetSlice).levelHistory).toHaveLength(1);
  });

  it("won't confirm an ability score improvement until both points are spent", async () => {
    const dialog = await openLevelUp();
    fireEvent.click(within(dialog).getByRole("radio", { name: /Sorcerer/ }));

    const confirm = within(dialog).getByRole("button", {
      name: /Level up to 10/,
    });
    expect(confirm.disabled).toBe(true);
    expect(within(dialog).getByText(/Assign 2 more points/)).toBeTruthy();

    const addCharisma = within(dialog).getByRole("button", {
      name: /Add a point to Charisma/,
    });
    fireEvent.click(addCharisma);
    expect(confirm.disabled).toBe(true);
    fireEvent.click(addCharisma);
    expect(confirm.disabled).toBe(false);

    fireEvent.click(confirm);
    await screen.findByRole("dialog", { name: /Level 10 reached/ });

    const sheet = readSlice(sheetSlice);
    expect(sheet.abilityScores.CHA).toBe(16);
    expect(sheet.classes[1]).toMatchObject({ id: "sorcerer", level: 4 });
    expect(readSlice(resourceMaxSlice).sorceryPoints).toBe(4);
    expect(readSlice(resourceMaxSlice).spellSlots[4]).toBe(1);
    expect(readSlice(preparedLimitsSlice).paladin).toBe(6);
  });

  it("undoes the last level-up", async () => {
    const dialog = await openLevelUp();
    fireEvent.click(
      within(dialog).getByRole("button", { name: /Level up to 10/ }),
    );
    const done = await screen.findByRole("dialog", {
      name: /Level 10 reached/,
    });
    fireEvent.click(
      within(done).getByRole("button", { name: /Level up again/ }),
    );

    const again = await screen.findByRole("dialog", { name: /^Level Up$/ });
    const undo = within(again).getByRole("button", {
      name: /Undo last level-up/,
    });
    fireEvent.click(undo);
    fireEvent.click(
      within(again).getByRole("button", { name: /Click again to undo/ }),
    );

    expect(readSlice(sheetSlice).classes[0].level).toBe(6);
    expect(readSlice(sheetSlice).levelHistory).toEqual([]);
    expect(readSlice(healthSlice)).toMatchObject({ currentHp: 61, maxHp: 61 });
    expect(readSlice(resourceMaxSlice).layOnHands).toBe(30);
  });
});

describe("Edit Sheet — smoke", () => {
  it("edits a score and everything derived follows", async () => {
    renderWithProviders(<SheetControls />);
    fireEvent.click(screen.getByRole("button", { name: /^Edit Sheet$/ }));
    const dialog = await screen.findByRole("dialog", { name: /^Edit Sheet$/ });

    fireEvent.click(within(dialog).getByRole("tab", { name: /Abilities/ }));
    const strength = within(dialog).getByRole("spinbutton", {
      name: /Strength/,
    });
    fireEvent.change(strength, { target: { value: "18" } });

    expect(readSlice(sheetSlice).abilityScores.STR).toBe(18);
    // Athletics: +4 Strength, +3 proficiency.
    expect(
      within(dialog).getByRole("button", { name: /Athletics: Proficient/ })
        .textContent,
    ).toContain("+7");
  });

  it("keeps a half-typed name out of the sheet", async () => {
    renderWithProviders(<SheetControls />);
    fireEvent.click(screen.getByRole("button", { name: /^Edit Sheet$/ }));
    const dialog = await screen.findByRole("dialog", { name: /^Edit Sheet$/ });

    const name = within(dialog).getByRole("textbox", { name: /^Name$/ });
    fireEvent.focus(name);
    fireEvent.change(name, { target: { value: "" } });
    expect(readSlice(sheetSlice).name).toBe("Sariel Hewlett");

    fireEvent.change(name, { target: { value: "Sariel the Bold" } });
    expect(readSlice(sheetSlice).name).toBe("Sariel the Bold");
  });
});
