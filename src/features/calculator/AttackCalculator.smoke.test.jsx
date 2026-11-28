import { describe, expect, it } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import AttackCalculator from "./AttackCalculator";
import { readSlice, resetCharacterStoreForTests } from "@/state/characterStore";
import { rollLogSlice } from "@/state/combat";
import { resourcesSlice } from "@/state/slices";
import { renderWithProviders } from "@/test/test-utils";

// The results grid (a <dl>): to-hit, damage, expected damage.
const results = () => document.querySelector(".attack-results").textContent;

describe("AttackCalculator — smoke", () => {
  it("shows the sheet's longsword numbers against AC 15", () => {
    renderWithProviders(<AttackCalculator />);

    expect(
      screen.getByRole("heading", { name: /Attack Calculator/ }),
    ).toBeTruthy();
    const text = results();
    // +3 Strength, +3 proficiency; needs a 9, so 60% including the crit.
    expect(text).toContain("+6");
    expect(text).toContain("60% to hit AC 15");
    // 1d10 rerolling 1s and 2s averages 6.3, plus 3.
    expect(text).toContain("9.3");
    expect(text).toContain("over 2 attacks");
  });

  it("applies Great Weapon Master and a smite", () => {
    renderWithProviders(<AttackCalculator />);

    fireEvent.click(
      screen.getByRole("checkbox", { name: /Great Weapon Master/ }),
    );
    expect(results()).toContain("+1");

    fireEvent.click(
      within(
        screen.getByRole("radiogroup", { name: /Divine Smite/ }),
      ).getByRole("radio", { name: "II" }),
    );
    expect(results()).toContain("3d8ro<3");
  });

  it("starts with the riders the active conditions grant", () => {
    resetCharacterStoreForTests({
      document: {
        conditions: [{ id: "bless", remainingTurns: 5 }],
      },
    });
    renderWithProviders(<AttackCalculator />);

    expect(screen.getByRole("checkbox", { name: /^Bless/ }).checked).toBe(true);
    expect(results()).toContain("+6 + 1d4");
  });

  it("rolls, logs, and spends the smite slot", () => {
    renderWithProviders(<AttackCalculator />);

    fireEvent.click(
      within(
        screen.getByRole("radiogroup", { name: /Divine Smite/ }),
      ).getByRole("radio", { name: "I" }),
    );
    const before = readSlice(resourcesSlice).spellSlots[1];

    fireEvent.click(screen.getByRole("button", { name: /^Roll attack$/ }));
    fireEvent.click(
      screen.getByRole("button", { name: /^Roll (crit )?damage$/ }),
    );

    const log = readSlice(rollLogSlice);
    expect(log).toHaveLength(2);
    expect(log[0]).toMatchObject({ kind: "damage" });
    expect(log[0].notes).toContain("Divine Smite");
    expect(log[1]).toMatchObject({ kind: "attack" });
    expect(readSlice(resourcesSlice).spellSlots[1]).toBe(before - 1);
  });

  it("drops the melee options for a spell attack", () => {
    renderWithProviders(<AttackCalculator />);

    fireEvent.change(screen.getByRole("combobox", { name: /^Attack$/ }), {
      target: { value: "firebolt" },
    });

    expect(
      screen.getByRole("checkbox", { name: /Melee weapon attack/ }).checked,
    ).toBe(false);
    expect(
      screen.queryByRole("checkbox", { name: /Great Weapon Master/ }),
    ).toBeNull();
    expect(results()).toContain("+5");
  });
});
