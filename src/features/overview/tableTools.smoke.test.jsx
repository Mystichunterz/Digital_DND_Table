import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import ActionsPanel from "./ActionsPanel";
import { readSlice, resetCharacterStoreForTests } from "@/state/characterStore";
import { rollLogSlice } from "@/state/combat";
import {
  conditionsSlice,
  healthSlice,
  hitDiceSlice,
  resourcesSlice,
} from "@/state/slices";
import { renderWithProviders, stubFetch } from "@/test/test-utils";

const SARIEL_HEALTH = {
  currentHp: 30,
  maxHp: 61,
  tempHp: 0,
  adjustment: 8,
  deathSaves: { successes: 0, failures: 0 },
};

describe("rests, Metamagic and conditions on the action bar", () => {
  beforeEach(() => {
    stubFetch(vi);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    resetCharacterStoreForTests();
  });

  it("spends a Hit Die on a short rest, then restores Channel Oath", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    resetCharacterStoreForTests({
      document: {
        health: SARIEL_HEALTH,
        resources: { channelOath: 0, sorceryPoints: 1 },
      },
    });
    renderWithProviders(<ActionsPanel />);

    fireEvent.click(screen.getByRole("button", { name: "Short rest" }));
    const dialog = await screen.findByRole("dialog", { name: "Short Rest" });
    expect(within(dialog).getByText(/6 of 6 left/)).toBeTruthy();
    expect(within(dialog).getByText(/3 of 3 left/)).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: /Roll d10/ }));

    const [roll] = readSlice(rollLogSlice);
    expect(roll.label).toBe("Hit Die (d10)");
    expect(readSlice(healthSlice).currentHp).toBe(30 + roll.total);
    expect(readSlice(hitDiceSlice).spent).toEqual({ 10: 1 });
    expect(within(dialog).getByText(/5 of 6 left/)).toBeTruthy();
    // Nothing else comes back until the rest is finished.
    expect(readSlice(resourcesSlice).channelOath).toBe(0);

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Finish Short Rest" }),
    );
    expect(screen.queryByRole("dialog", { name: "Short Rest" })).toBeNull();
    expect(readSlice(resourcesSlice).channelOath).toBe(2);
    // Sorcery points wait for a long rest.
    expect(readSlice(resourcesSlice).sorceryPoints).toBe(1);
  });

  it("restores nothing when the short rest is cancelled", async () => {
    resetCharacterStoreForTests({
      document: { resources: { channelOath: 0 } },
    });
    renderWithProviders(<ActionsPanel />);

    fireEvent.click(screen.getByRole("button", { name: "Short rest" }));
    const dialog = await screen.findByRole("dialog", { name: "Short Rest" });
    // At full hit points there is nothing to heal.
    expect(
      within(dialog).getByRole("button", { name: /Roll d10/ }).disabled,
    ).toBe(true);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(readSlice(resourcesSlice).channelOath).toBe(0);
  });

  it("gives back half the Hit Dice and a level of exhaustion on a long rest", () => {
    resetCharacterStoreForTests({
      document: {
        hitDice: { spent: { 10: 6, 6: 3 } },
        conditions: [{ id: "exhaustion", level: 2 }],
      },
    });
    renderWithProviders(<ActionsPanel />);

    fireEvent.click(screen.getByRole("button", { name: "Long rest" }));

    expect(readSlice(hitDiceSlice).spent).toEqual({ 10: 2, 6: 3 });
    expect(
      readSlice(conditionsSlice).find((entry) => entry.id === "exhaustion")
        .level,
    ).toBe(1);
  });

  it("spends sorcery points for Metamagic, and refuses when short", () => {
    renderWithProviders(<ActionsPanel />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Quickened Spell — spend 2 sorcery points",
      }),
    );
    expect(readSlice(resourcesSlice).sorceryPoints).toBe(1);
    expect(screen.getByText("Spent 2 sorcery points · 1 left.")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Quickened Spell — not enough sorcery points",
      }),
    );
    expect(readSlice(resourcesSlice).sorceryPoints).toBe(1);
    expect(screen.getByText("Needs 2 sorcery points — 1 left.")).toBeTruthy();
  });

  it("asks Twinned Spell for the spell level and charges that", () => {
    renderWithProviders(<ActionsPanel />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Twinned Spell — choose the spell level",
      }),
    );
    const picker = screen.getByRole("dialog", {
      name: "Twinned Spell: spell level",
    });
    // Sariel has slots up to 3rd level.
    expect(
      within(picker)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Cantrip · 1", "1st · 1", "2nd · 2", "3rd · 3"]);

    fireEvent.click(within(picker).getByRole("button", { name: "2nd · 2" }));
    expect(readSlice(resourcesSlice).sorceryPoints).toBe(1);
  });

  it("won't take an action while stunned", () => {
    resetCharacterStoreForTests({
      document: { conditions: [{ id: "stunned" }] },
    });
    renderWithProviders(<ActionsPanel />);

    const [tile] = screen.getAllByRole("button", {
      name: "Main Attack (action) — can't act while Stunned",
    });
    fireEvent.click(tile);

    expect(readSlice(resourcesSlice).action).toBe(1);
    expect(readSlice(rollLogSlice)).toEqual([]);
    expect(screen.getByText(/Can't act while Stunned/)).toBeTruthy();
  });

  it("marks the roll mode a condition imposes", () => {
    resetCharacterStoreForTests({
      document: { conditions: [{ id: "poisoned" }] },
    });
    renderWithProviders(<ActionsPanel />);

    const toggle = screen.getByRole("radiogroup", { name: "Attack roll mode" });
    const disadvantage = within(toggle).getByRole("radio", {
      name: "Roll attacks with disadvantage",
    });
    expect(disadvantage.className).toMatch(/is-forced/);
    expect(disadvantage.title).toMatch(/disadvantage from Poisoned/);
  });
});
