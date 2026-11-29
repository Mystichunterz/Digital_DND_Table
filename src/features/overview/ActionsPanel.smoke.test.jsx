import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import ActionsPanel from "./ActionsPanel";
import { renderWithProviders, stubFetch } from "@/test/test-utils";

describe("ActionsPanel — smoke", () => {
  beforeEach(() => {
    stubFetch(vi);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("renders the panel heading and the major top-level regions", () => {
    renderWithProviders(<ActionsPanel />);

    // Panel header
    expect(
      screen.getByRole("heading", { name: /Actions \/ Spells/i }),
    ).toBeTruthy();

    // Filter tabs (the OptionTabStrip extraction)
    expect(
      screen.getByRole("tablist", { name: /Action filters/i }),
    ).toBeTruthy();

    // Category tabs (the second OptionTabStrip)
    expect(
      screen.getByRole("tablist", { name: /Category focus controls/i }),
    ).toBeTruthy();

    // Metamagic rail (the MetamagicTray extraction)
    expect(
      screen.getByRole("complementary", { name: /Metamagic options/i }),
    ).toBeTruthy();

    // Header controls
    expect(screen.getByRole("button", { name: /^Spellbook$/ })).toBeTruthy();
    expect(
      screen.getByRole("radiogroup", { name: /Attack roll mode/i }),
    ).toBeTruthy();

    // Layout export/import live in the gear menu
    expect(
      screen.queryByRole("button", { name: /^Export Layout$/ }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: /Configure resources/i }),
    );
    expect(
      screen.getByRole("button", { name: /^Export Layout$/ }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /^Import Layout$/ }),
    ).toBeTruthy();
  });

  it("opens the SpellbookOverlay when the Spellbook button is clicked", async () => {
    renderWithProviders(<ActionsPanel />);

    // Closed by default — no dialog in the document.
    expect(screen.queryByRole("dialog", { name: /Spellbook/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Spellbook$/ }));

    // SpellbookOverlay is lazy-loaded — wait for the Suspense boundary
    // to resolve before asserting on the dialog subtree.
    expect(
      await screen.findByRole("dialog", { name: /Spellbook/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole("navigation", { name: /Spellbook tabs/i }),
    ).toBeTruthy();
  });
});
