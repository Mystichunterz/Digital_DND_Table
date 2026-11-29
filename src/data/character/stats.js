import { deriveCharacter, sanitizeSheet } from "@/lib/rules/sheet";
import { SARIEL_SHEET } from "./sheet";

// Token values from the seed sheet (no conditions applied), used as the
// formula fallback when no live character is in scope — tests, mostly.
// Live values flow through CharacterStatsContext.
export const DEFAULT_TOKEN_VALUES = deriveCharacter(
  sanitizeSheet(SARIEL_SHEET, SARIEL_SHEET),
).tokenValues;
