import { ACTION_LIBRARY } from "@/data/actionsCatalog";
import { IS_BUILT_IN_CHARACTER } from "@/state/slices";

// The ability list was written for the built-in character, whose bar
// starts with all of it laid out. A character created later starts with
// just the common actions; their class abilities are dragged in from the
// Spellbook.
const isPrefilled = (sectionConfig) =>
  IS_BUILT_IN_CHARACTER || sectionConfig.categoryId === "common";

export const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "action", label: "Act" },
  { id: "bonus", label: "Bon" },
  { id: "reaction", label: "Rct" },
  { id: "utility", label: "Utl" },
  { id: "C", label: "C" },
  { id: "I", label: "I" },
  { id: "II", label: "II" },
  { id: "III", label: "III" },
  { id: "IV", label: "IV" },
  { id: "V", label: "V" },
];

export const SECTION_CONFIG = [
  { id: "common", categoryId: "common", label: "Common", defaultColumns: 4 },
  {
    // Named for the character this list was written for; anyone else
    // just sees their class abilities here.
    id: "paladin",
    categoryId: "paladin",
    label: IS_BUILT_IN_CHARACTER ? "Paladin" : "Class",
    defaultColumns: 5,
  },
  { id: "items", categoryId: "items", label: "Items", defaultColumns: 4 },
];

export const CATEGORY_TABS = SECTION_CONFIG.map((section) => ({
  id: section.id,
  label: section.label,
}));

export const TOTAL_SECTION_COLUMNS = SECTION_CONFIG.reduce(
  (sum, section) => sum + section.defaultColumns,
  0,
);

export const DEFAULT_SECTION_COLUMNS = SECTION_CONFIG.map(
  (section) => section.defaultColumns,
);

export const SECTION_SLOT_ROWS = 5;
export const SECTION_SLOT_COUNT = TOTAL_SECTION_COLUMNS * SECTION_SLOT_ROWS;
export const SECTION_IDS = SECTION_CONFIG.map((section) => section.id);

const LEGACY_LAYOUT_SECTION_IDS = ["mobility", "offense", "support"];

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

// Each group is a grid TOTAL_SECTION_COLUMNS wide, of which only its own
// columns show until the group is given the whole bar. Slots are numbered
// row by row across the full width, so filling them in numeric order
// would hide most of a group's abilities in the overflow.
//
// This is the order to fill a group's slots instead: the columns that
// show, row by row, then the hidden ones.
export const slotFillOrder = (sectionConfig) => {
  const visibleColumns = sectionConfig.defaultColumns;
  const visible = [];
  const hidden = [];

  for (let row = 0; row < SECTION_SLOT_ROWS; row += 1) {
    for (let column = 0; column < TOTAL_SECTION_COLUMNS; column += 1) {
      const index = row * TOTAL_SECTION_COLUMNS + column;
      (column < visibleColumns ? visible : hidden).push(index);
    }
  }

  return [...visible, ...hidden];
};

const buildInitialSectionLayout = (sectionConfig) => {
  const actions = isPrefilled(sectionConfig)
    ? (ACTION_LIBRARY[sectionConfig.categoryId] ?? [])
    : [];
  const slots = Array(SECTION_SLOT_COUNT).fill(null);
  const order = slotFillOrder(sectionConfig);

  actions.forEach((action, index) => {
    if (index < order.length) {
      slots[order[index]] = action.id;
    }
  });

  return slots;
};

export const createInitialSectionLayouts = () => {
  const layouts = {};

  SECTION_CONFIG.forEach((section) => {
    layouts[section.id] = buildInitialSectionLayout(section);
  });

  return layouts;
};

const getImportedSlots = (importedSectionLayout) => {
  if (Array.isArray(importedSectionLayout)) {
    return importedSectionLayout;
  }

  if (!importedSectionLayout || typeof importedSectionLayout !== "object") {
    return [];
  }

  const legacySlots = [];

  LEGACY_LAYOUT_SECTION_IDS.forEach((legacySectionId) => {
    const maybeSlots = importedSectionLayout[legacySectionId];

    if (Array.isArray(maybeSlots)) {
      legacySlots.push(...maybeSlots);
    }
  });

  return legacySlots;
};

const normalizeImportedSectionLayout = (
  sectionConfig,
  importedSectionLayout,
) => {
  const actions = ACTION_LIBRARY[sectionConfig.categoryId] ?? [];
  const allowedActionIds = new Set(actions.map((action) => action.id));
  const importedSlots = getImportedSlots(importedSectionLayout);
  const normalizedSlots = Array(SECTION_SLOT_COUNT).fill(null);

  for (let index = 0; index < SECTION_SLOT_COUNT; index += 1) {
    const maybeActionId = importedSlots[index];

    if (
      typeof maybeActionId === "string" &&
      allowedActionIds.has(maybeActionId)
    ) {
      normalizedSlots[index] = maybeActionId;
    }
  }

  const seenActionIds = new Set();

  for (let index = 0; index < normalizedSlots.length; index += 1) {
    const actionId = normalizedSlots[index];

    if (!actionId || seenActionIds.has(actionId)) {
      normalizedSlots[index] = null;
      continue;
    }

    seenActionIds.add(actionId);
  }

  // Abilities added to the list since the layout was saved get a slot —
  // but only where the bar is meant to show everything.
  const missingActionIds = isPrefilled(sectionConfig)
    ? actions
        .map((action) => action.id)
        .filter((actionId) => !seenActionIds.has(actionId))
    : [];

  const order = slotFillOrder(sectionConfig);

  missingActionIds.forEach((actionId) => {
    const slotIndex = order.find((index) => normalizedSlots[index] === null);

    if (slotIndex !== undefined) {
      normalizedSlots[slotIndex] = actionId;
      seenActionIds.add(actionId);
    }
  });

  return normalizedSlots;
};

export const normalizeImportedLayouts = (importedLayouts) => {
  const baseLayouts = createInitialSectionLayouts();

  if (!importedLayouts || typeof importedLayouts !== "object") {
    return baseLayouts;
  }

  SECTION_CONFIG.forEach((section) => {
    baseLayouts[section.id] = normalizeImportedSectionLayout(
      section,
      importedLayouts[section.id] ?? importedLayouts[section.categoryId],
    );
  });

  return baseLayouts;
};
