// Per-character state lives in the local API's SQLite store, one JSON
// document per character. The app keeps a single in-memory copy of the
// active character's document in `@/state/characterStore`; this module is
// only the HTTP layer.

const ACTIVE_CHARACTER_STORAGE_KEY = "dnd-table:active-character";
const CHARACTER_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

export const DEFAULT_CHARACTER_ID = "default";

export const isValidCharacterId = (value) =>
  typeof value === "string" && CHARACTER_ID_PATTERN.test(value);

const readActiveCharacterId = () => {
  try {
    const stored = window.localStorage.getItem(ACTIVE_CHARACTER_STORAGE_KEY);
    if (isValidCharacterId(stored)) {
      return stored;
    }
  } catch {
    // Storage unavailable (private mode, tests) — fall through.
  }
  return DEFAULT_CHARACTER_ID;
};

// The active character is fixed for the lifetime of the page. Switching
// characters stores the new id and reloads, so every panel starts from a
// clean slate instead of juggling two characters' state in memory.
export const CHARACTER_ID = readActiveCharacterId();

export const switchActiveCharacter = (characterId) => {
  if (!isValidCharacterId(characterId)) {
    return;
  }
  try {
    window.localStorage.setItem(ACTIVE_CHARACTER_STORAGE_KEY, characterId);
  } catch {
    // Without storage the choice can't survive the reload; nothing to do.
  }
  window.location.assign("/");
};

export const characterStateUrl = (characterId = CHARACTER_ID) =>
  `/api/state/${characterId}`;

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

// Resolves to the saved state object, or null when nothing has been saved
// yet (an empty document, or a 404 from older servers). Network failures
// and server errors reject, so callers can tell "nothing saved" apart from
// "could not find out".
export const fetchCharacterState = async (characterId = CHARACTER_ID) => {
  const response = await fetch(characterStateUrl(characterId));
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Could not load saved state (HTTP ${response.status}).`);
  }
  const saved = await response.json();
  if (!isPlainObject(saved) || Object.keys(saved).length === 0) {
    return null;
  }
  return saved;
};

// Shallow-merges `partial` into the saved document (top-level keys).
// `partial` may be an object or an already-serialised JSON string.
export const patchCharacterState = async (
  partial,
  { characterId = CHARACTER_ID, keepalive = false } = {},
) => {
  const response = await fetch(characterStateUrl(characterId), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: typeof partial === "string" ? partial : JSON.stringify(partial),
    keepalive,
  });
  if (!response.ok) {
    const error = new Error(`Save failed: HTTP ${response.status}`);
    error.statusCode = response.status;
    throw error;
  }
};

export const listCharacters = async () => {
  const response = await fetch("/api/characters");
  if (!response.ok) {
    throw new Error(`Could not list characters (HTTP ${response.status}).`);
  }
  const payload = await response.json();
  return Array.isArray(payload?.characters) ? payload.characters : [];
};

export const putCharacterState = async (characterId, state) => {
  const response = await fetch(characterStateUrl(characterId), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state),
  });
  if (!response.ok) {
    throw new Error(`Could not save character (HTTP ${response.status}).`);
  }
};

export const deleteCharacterState = async (characterId) => {
  const response = await fetch(characterStateUrl(characterId), {
    method: "DELETE",
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`Could not delete character (HTTP ${response.status}).`);
  }
};
