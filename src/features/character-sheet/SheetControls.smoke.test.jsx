import { describe, expect, it } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import SheetControls from "./SheetControls";
import { SARIEL_SHEET } from "@/data/character/sheet";
import { readSlice, resetCharacterStoreForTests } from "@/state/characterStore";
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

  it("takes a feat from the list and applies what it changes", async () => {
    const dialog = await openLevelUp();
    fireEvent.click(within(dialog).getByRole("radio", { name: /Sorcerer/ }));
    fireEvent.click(within(dialog).getByRole("tab", { name: /^Feat$/ }));

    const confirm = within(dialog).getByRole("button", {
      name: /Level up to 10/,
    });
    expect(confirm.disabled).toBe(true);
    expect(within(dialog).getByText(/Choose a feat/)).toBeTruthy();

    // Resilient needs to know which ability before it can be taken.
    fireEvent.click(within(dialog).getByRole("radio", { name: /^Resilient/ }));
    expect(confirm.disabled).toBe(true);
    expect(
      within(dialog).getByText(/Choose the ability Resilient raises/),
    ).toBeTruthy();

    fireEvent.click(
      within(dialog).getByRole("radio", { name: /^Constitution$/ }),
    );
    expect(
      within(dialog).getByText(/proficiency in Constitution saving throws/),
    ).toBeTruthy();
    expect(confirm.disabled).toBe(false);

    fireEvent.click(confirm);
    await screen.findByRole("dialog", { name: /Level 10 reached/ });

    const sheet = readSlice(sheetSlice);
    expect(sheet.feats).toEqual([
      "Great Weapon Master",
      "Resilient (Constitution)",
    ]);
    expect(sheet.abilityScores.CON).toBe(13);
    expect(sheet.saveProficiencies).toContain("CON");
  });

  it("narrows the feat list as you type, and keeps a feat of your own", async () => {
    const dialog = await openLevelUp();
    fireEvent.click(within(dialog).getByRole("radio", { name: /Sorcerer/ }));
    fireEvent.click(within(dialog).getByRole("tab", { name: /^Feat$/ }));

    const search = within(dialog).getByRole("textbox", { name: /^Feat$/ });
    fireEvent.change(search, { target: { value: "caster" } });
    const matches = within(dialog)
      .getAllByRole("radio")
      .filter((radio) => radio.classList.contains("level-up-option"));
    expect(matches.map((radio) => radio.textContent)).toEqual([
      expect.stringMatching(/^Ritual Caster/),
      expect.stringMatching(/^War Caster/),
    ]);

    fireEvent.change(search, { target: { value: "Fey Touched" } });
    expect(
      within(dialog).getByText(/No feat in the list matches/),
    ).toBeTruthy();
    expect(within(dialog).getByText(/recorded by name/)).toBeTruthy();

    fireEvent.click(
      within(dialog).getByRole("button", { name: /Level up to 10/ }),
    );
    await screen.findByRole("dialog", { name: /Level 10 reached/ });
    expect(readSlice(sheetSlice).feats).toContain("Fey Touched");
  });

  it("asks a new 3rd-level sorcerer for two Metamagic options", async () => {
    resetCharacterStoreForTests({
      document: {
        sheet: {
          ...SARIEL_SHEET,
          classes: [
            { id: "paladin", level: 6, subclass: "Oath of Vengeance" },
            { id: "sorcerer", level: 2, subclass: "Divine Soul" },
          ],
          metamagic: [],
        },
      },
    });
    const dialog = await openLevelUp();
    fireEvent.click(within(dialog).getByRole("radio", { name: /Sorcerer/ }));

    const confirm = within(dialog).getByRole("button", {
      name: /Level up to 9/,
    });
    expect(confirm.disabled).toBe(true);
    expect(
      within(dialog).getByText(/Choose 2 more Metamagic options/),
    ).toBeTruthy();

    fireEvent.click(
      within(dialog).getByRole("button", { name: /Quickened Spell/ }),
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: /Twinned Spell/ }),
    );
    // Two is all this level grants.
    expect(
      within(dialog).getByRole("button", { name: /Subtle Spell/ }).disabled,
    ).toBe(true);
    expect(confirm.disabled).toBe(false);

    fireEvent.click(confirm);
    const done = await screen.findByRole("dialog", { name: /Level 9 reached/ });
    expect(within(done).getByText("Quickened Spell")).toBeTruthy();
    expect(readSlice(sheetSlice).metamagic).toEqual([
      "quickened-spell",
      "twinned-spell",
    ]);
  });

  it("asks a 2nd-level paladin for a fighting style", async () => {
    resetCharacterStoreForTests({
      document: {
        sheet: {
          ...SARIEL_SHEET,
          classes: [{ id: "paladin", level: 1, subclass: "" }],
          fightingStyles: [],
          metamagic: [],
        },
      },
    });
    const dialog = await openLevelUp();
    const confirm = within(dialog).getByRole("button", {
      name: /Level up to 2/,
    });
    expect(confirm.disabled).toBe(true);
    expect(within(dialog).getByText(/Choose a fighting style/)).toBeTruthy();
    // Archery is not a paladin's to take.
    expect(
      within(dialog).queryByRole("radio", { name: /^Archery/ }),
    ).toBeNull();

    fireEvent.click(within(dialog).getByRole("radio", { name: /^Defense/ }));
    fireEvent.click(confirm);
    await screen.findByRole("dialog", { name: /Level 2 reached/ });
    expect(readSlice(sheetSlice).fightingStyles).toEqual(["defense"]);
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

  it("sets fighting styles and Metamagic by hand", async () => {
    renderWithProviders(<SheetControls />);
    fireEvent.click(screen.getByRole("button", { name: /^Edit Sheet$/ }));
    const dialog = await screen.findByRole("dialog", { name: /^Edit Sheet$/ });
    fireEvent.click(within(dialog).getByRole("tab", { name: /Combat/ }));

    const defense = within(dialog).getByRole("button", { name: "Defense" });
    expect(defense.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(defense);
    expect(readSlice(sheetSlice).fightingStyles).toEqual([
      "great-weapon-fighting",
      "defense",
    ]);

    // Sariel knows two options; taking one away leaves the other.
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Twinned Spell" }),
    );
    expect(readSlice(sheetSlice).metamagic).toEqual(["quickened-spell"]);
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
