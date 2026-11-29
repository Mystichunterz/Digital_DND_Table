import { describe, it, expect } from "vitest";
import {
  SECTION_CONFIG,
  SECTION_SLOT_COUNT,
  SECTION_SLOT_ROWS,
  clamp,
  TOTAL_SECTION_COLUMNS,
  createInitialSectionLayouts,
  normalizeImportedLayouts,
  slotFillOrder,
} from "./sectionLayout";

describe("clamp", () => {
  it("returns the value when in range", () => {
    expect(clamp(5, 0, 10)).toBe(5);
  });

  it("clamps to the minimum when below", () => {
    expect(clamp(-3, 0, 10)).toBe(0);
  });

  it("clamps to the maximum when above", () => {
    expect(clamp(99, 0, 10)).toBe(10);
  });
});

describe("section slot geometry", () => {
  it("scales row count by total columns from SECTION_CONFIG", () => {
    const expectedColumns = SECTION_CONFIG.reduce(
      (sum, section) => sum + section.defaultColumns,
      0,
    );

    expect(SECTION_SLOT_COUNT).toBe(expectedColumns * SECTION_SLOT_ROWS);
  });
});

describe("createInitialSectionLayouts", () => {
  it("produces one slot array per section, sized to the slot count", () => {
    const layouts = createInitialSectionLayouts();

    SECTION_CONFIG.forEach((section) => {
      expect(layouts[section.id]).toBeInstanceOf(Array);
      expect(layouts[section.id].length).toBe(SECTION_SLOT_COUNT);
    });
  });
});

describe("slotFillOrder", () => {
  const common = SECTION_CONFIG.find((section) => section.id === "common");

  it("covers every slot exactly once", () => {
    const order = slotFillOrder(common);
    expect(order).toHaveLength(SECTION_SLOT_COUNT);
    expect(new Set(order).size).toBe(SECTION_SLOT_COUNT);
  });

  it("fills the columns that show, row by row, before the hidden ones", () => {
    const order = slotFillOrder(common);
    const visibleCount = common.defaultColumns * SECTION_SLOT_ROWS;

    expect(order.slice(0, common.defaultColumns + 1)).toEqual([
      0,
      1,
      2,
      3,
      TOTAL_SECTION_COLUMNS,
    ]);
    for (const index of order.slice(0, visibleCount)) {
      expect(index % TOTAL_SECTION_COLUMNS).toBeLessThan(common.defaultColumns);
    }
    for (const index of order.slice(visibleCount)) {
      expect(index % TOTAL_SECTION_COLUMNS).toBeGreaterThanOrEqual(
        common.defaultColumns,
      );
    }
  });
});

describe("default layout", () => {
  it("puts every common action where it can be seen", () => {
    const common = SECTION_CONFIG.find((section) => section.id === "common");
    const slots = createInitialSectionLayouts().common;
    const placed = slots
      .map((id, index) => ({ id, column: index % TOTAL_SECTION_COLUMNS }))
      .filter((slot) => slot.id);

    expect(placed.map((slot) => slot.id)).toContain("main-attack");
    for (const slot of placed) {
      expect(slot.column).toBeLessThan(common.defaultColumns);
    }
  });

  it("adds an ability missing from a saved layout to a visible slot", () => {
    const saved = createInitialSectionLayouts();
    const index = saved.common.indexOf("main-attack");
    saved.common[index] = null;

    const repaired = normalizeImportedLayouts(saved).common;
    const restoredAt = repaired.indexOf("main-attack");
    expect(restoredAt).toBe(index);
  });
});

describe("normalizeImportedLayouts", () => {
  it("returns the default layouts when input is null or malformed", () => {
    const baseline = createInitialSectionLayouts();

    expect(normalizeImportedLayouts(null)).toEqual(baseline);
    expect(normalizeImportedLayouts("nonsense")).toEqual(baseline);
  });

  it("ignores action ids that aren't in the section's category", () => {
    const result = normalizeImportedLayouts({
      common: ["not-a-real-action", "also-not-real"],
    });

    expect(result.common.every((slot) => slot !== "not-a-real-action")).toBe(
      true,
    );
  });
});
