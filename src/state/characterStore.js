import { useCallback, useSyncExternalStore } from "react";
import {
  CHARACTER_ID,
  fetchCharacterState,
  patchCharacterState,
} from "@/api/characterState";

// One in-memory copy of the active character's saved state document.
//
// The document is a flat object of top-level "slices" (health, sheet,
// resources, inventory, …). It is fetched once per page load; every
// component that needs a slice reads it from here with `useSlice`, so two
// panels showing the same value can never disagree, and switching tabs
// never re-fetches or flashes defaults.
//
// Writes are synchronous in memory and saved to the API as a debounced
// PATCH of just the slices that changed.

const SAVE_DEBOUNCE_MS = 400;
// Browsers reject keepalive requests with bodies over ~64 KB.
const KEEPALIVE_MAX_BYTES = 60_000;

const NOOP = () => {};

const createState = () => ({
  document: {},
  // "idle" → "loading" → "ready". `offline` is set when the initial load
  // failed: the app then runs on defaults and never writes, so it cannot
  // overwrite saved data it never saw.
  status: "idle",
  offline: false,
  loadPromise: null,
});

let store = createState();
let statusSnapshot = { status: store.status, offline: store.offline };
const listeners = new Set();
const sliceCache = new Map();
const dirtyKeys = new Set();
let saveTimer = null;
let saveObserver = { begin: NOOP, end: NOOP };
// Tests switch saving off so stray debounce timers never hit the network.
let persistenceEnabled = true;

const emit = () => {
  for (const listener of listeners) {
    listener();
  }
};

const setStatus = (status, offline = store.offline) => {
  store.status = status;
  store.offline = offline;
  statusSnapshot = { status, offline };
};

export const subscribeCharacterStore = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const loadCharacterStore = () => {
  if (store.loadPromise) {
    return store.loadPromise;
  }

  const target = store;
  setStatus("loading");

  target.loadPromise = fetchCharacterState(CHARACTER_ID)
    .then(
      (saved) => {
        if (store !== target) return;
        // Keep anything written while the load was in flight.
        store.document = { ...(saved ?? {}), ...store.document };
        setStatus("ready", false);
      },
      () => {
        if (store !== target) return;
        setStatus("ready", true);
      },
    )
    .then(() => {
      if (store === target) emit();
    });

  return target.loadPromise;
};

export const getCharacterStoreStatus = () => statusSnapshot;

export const isCharacterStoreReady = () => store.status === "ready";

// The raw saved document. Prefer slices; this exists for the legacy
// hydrate-then-persist hooks and for export.
export const getCharacterDocument = () => store.document;

const scheduleSave = () => {
  if (saveTimer) {
    clearTimeout(saveTimer);
  }
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushCharacterStore();
  }, SAVE_DEBOUNCE_MS);
};

// Sends every unsaved slice now. Resolves when the request settles (never
// rejects — failures are reported through the save observer and the slices
// stay dirty, so the next change retries them).
export const flushCharacterStore = ({ keepalive = false } = {}) => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }

  if (dirtyKeys.size === 0) {
    return Promise.resolve();
  }

  if (store.offline || !persistenceEnabled) {
    dirtyKeys.clear();
    return Promise.resolve();
  }

  const keys = [...dirtyKeys];
  dirtyKeys.clear();

  const partial = {};
  for (const key of keys) {
    partial[key] = store.document[key] ?? null;
  }

  const body = JSON.stringify(partial);
  const observer = saveObserver;
  observer.begin();

  return patchCharacterState(body, {
    keepalive: keepalive && body.length < KEEPALIVE_MAX_BYTES,
  }).then(
    () => observer.end({ ok: true }),
    (error) => {
      for (const key of keys) {
        dirtyKeys.add(key);
      }
      observer.end({ ok: false, error });
    },
  );
};

// Turns saving off (or back on). Off means nothing in memory is written
// again — used just before the active character is deleted or replaced by
// a restored backup, so a late save can't bring the old state back.
export const setCharacterStorePersistence = (enabled) => {
  persistenceEnabled = Boolean(enabled);
  if (!persistenceEnabled) {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    dirtyKeys.clear();
  }
};

export const isCharacterStorePersisting = () => persistenceEnabled;

// Lets the React tree (PersistenceStatusProvider) observe saves made by
// this module-level store.
export const setCharacterStoreSaveObserver = (observer) => {
  saveObserver = observer ?? { begin: NOOP, end: NOOP };
  return () => {
    if (saveObserver === observer) {
      saveObserver = { begin: NOOP, end: NOOP };
    }
  };
};

// Records a write that another code path already sent to the API (the
// legacy per-panel PATCH hooks), so later readers see it.
export const mergeIntoCharacterDocument = (partial) => {
  if (!partial || typeof partial !== "object") {
    return;
  }
  store.document = { ...store.document, ...partial };
  emit();
};

// ── slices ────────────────────────────────────────────────────────────

// A slice names one top-level key of the document and knows how to turn
// whatever was saved (possibly nothing, possibly an older shape) into a
// valid value. `sanitize(undefined)` must return the default.
export const defineSlice = ({ key, sanitize }) => {
  if (typeof key !== "string" || key === "") {
    throw new Error("defineSlice: key is required");
  }
  if (typeof sanitize !== "function") {
    throw new Error(`defineSlice(${key}): sanitize is required`);
  }
  return Object.freeze({ key, sanitize });
};

export const readSlice = (slice) => {
  const raw = store.document[slice.key];
  const cached = sliceCache.get(slice.key);

  if (cached && cached.raw === raw && cached.slice === slice) {
    return cached.value;
  }

  const value = slice.sanitize(raw);
  sliceCache.set(slice.key, { slice, raw, value });
  return value;
};

export const writeSlice = (slice, updater) => {
  const current = readSlice(slice);
  const next = typeof updater === "function" ? updater(current) : updater;

  if (Object.is(next, current)) {
    return;
  }

  store.document = { ...store.document, [slice.key]: next };
  sliceCache.set(slice.key, { slice, raw: next, value: next });
  dirtyKeys.add(slice.key);
  scheduleSave();
  emit();
};

// [value, setValue] for one slice, shared by every component that uses it.
// `setValue` accepts a value or an updater function, like useState.
export const useSlice = (slice) => {
  const getSnapshot = useCallback(() => readSlice(slice), [slice]);
  const value = useSyncExternalStore(subscribeCharacterStore, getSnapshot);
  const setValue = useCallback(
    (updater) => writeSlice(slice, updater),
    [slice],
  );
  return [value, setValue];
};

export const useCharacterStoreStatus = () =>
  useSyncExternalStore(subscribeCharacterStore, getCharacterStoreStatus);

// ── page lifecycle ────────────────────────────────────────────────────

if (typeof window !== "undefined") {
  const flushOnHide = () => {
    flushCharacterStore({ keepalive: true });
  };
  window.addEventListener("pagehide", flushOnHide);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushOnHide();
    }
  });
}

// ── tests ─────────────────────────────────────────────────────────────

// Replaces the store with a known document, already loaded (or, with
// `ready: false`, untouched so a test can drive the real load). Saving is
// off unless a test asks for it with `persist: true`.
export const resetCharacterStoreForTests = ({
  document: initialDocument = {},
  ready = true,
  persist = false,
} = {}) => {
  persistenceEnabled = persist;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  dirtyKeys.clear();
  sliceCache.clear();
  store = createState();
  store.document = { ...initialDocument };
  if (ready) {
    store.loadPromise = Promise.resolve();
    setStatus("ready", false);
  } else {
    setStatus("idle", false);
  }
  emit();
};
