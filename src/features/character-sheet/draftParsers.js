// Parsers and validators for DraftField.

export const parseInteger = (text) =>
  text.trim() === "" ? Number.NaN : Math.floor(Number(text));

export const isFiniteNumber = (value) => Number.isFinite(value);

// "a, b, c" → ["a", "b", "c"]
export const parseList = (text) =>
  text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
