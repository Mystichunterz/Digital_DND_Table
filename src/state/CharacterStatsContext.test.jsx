import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { SARIEL_SHEET } from "@/data/character/sheet";
import { useCharacterStats } from "./CharacterStatsContext";
import { resetCharacterStoreForTests } from "./characterStore";
import { BUILT_IN_SEED } from "./inventory";
import { renderWithProviders } from "@/test/test-utils";

const Probe = () => {
  const { armorClass, armorClassSources } = useCharacterStats();
  return (
    <output>
      {armorClass} from {armorClassSources.join(" + ") || "the sheet"}
    </output>
  );
};

const armourClassWith = (document) => {
  resetCharacterStoreForTests({ document });
  renderWithProviders(<Probe />);
  return screen.getByRole("status").textContent;
};

describe("armour class", () => {
  it("comes from the plate she wears", () => {
    expect(armourClassWith({})).toBe("18 from Adamantine Plate");
  });

  it("adds 1 for the Defense fighting style while armour is worn", () => {
    expect(
      armourClassWith({
        sheet: { ...SARIEL_SHEET, fightingStyles: ["defense"] },
      }),
    ).toBe("19 from Adamantine Plate + Defense fighting style");
  });

  it("leaves the sheet's own number alone when no armour is worn", () => {
    expect(
      armourClassWith({
        sheet: { ...SARIEL_SHEET, fightingStyles: ["defense"] },
        inventory: {
          seed: BUILT_IN_SEED,
          quantities: { longsword: 1 },
          equipped: { mainHand: "longsword" },
        },
      }),
    ).toBe("18 from the sheet");
  });
});
