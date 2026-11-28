import { defineSlice } from "@/state/characterStore";
import {
  DEFAULT_SECTION_COLUMNS,
  TOTAL_SECTION_COLUMNS,
  normalizeImportedLayouts,
} from "./sectionLayout";
import {
  sanitizePreparedLimitsByClass,
  sanitizePreparedSpellIds,
} from "../spellbook/preparedSpells";

// The action bar's saved state: which tile sits in which slot, how wide
// each group is, and the prepared-spell picks and limits.

export const sectionLayoutsSlice = defineSlice({
  key: "sectionLayouts",
  // Also repairs layouts saved before an ability was added or removed.
  sanitize: (raw) => normalizeImportedLayouts(raw),
});

const isValidColumns = (value) =>
  Array.isArray(value) &&
  value.length === DEFAULT_SECTION_COLUMNS.length &&
  value.every((count) => Number.isInteger(count) && count >= 0) &&
  value.reduce((sum, count) => sum + count, 0) === TOTAL_SECTION_COLUMNS;

export const sectionColumnsSlice = defineSlice({
  key: "sectionColumns",
  sanitize: (raw) => (isValidColumns(raw) ? raw : DEFAULT_SECTION_COLUMNS),
});

export const preparedLimitsSlice = defineSlice({
  key: "preparedLimitsByClass",
  sanitize: (raw) => sanitizePreparedLimitsByClass(raw),
});

// Not capped here: the limit is a separate slice and can change (level-up,
// manual edit) without discarding picks. The cap is applied when toggling.
export const preparedSpellIdsSlice = defineSlice({
  key: "preparedSpellIds",
  sanitize: (raw) => sanitizePreparedSpellIds(raw),
});
