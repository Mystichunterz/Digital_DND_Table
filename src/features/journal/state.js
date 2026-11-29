import { useCallback, useEffect, useReducer, useRef } from "react";
import {
  createNote as apiCreate,
  deleteNote as apiDelete,
  listNotes as apiList,
  updateNote as apiUpdate,
} from "@/api/journal";

const SAVE_DEBOUNCE_MS = 500;
const SAVING_INDICATOR_DELAY_MS = 350;
const SAVED_FADE_MS = 1200;

const SAVE_FIELDS = ["title", "body", "tags"];

const noteFromServer = (note) => ({
  id: note.id,
  title: note.title,
  body: note.body ?? "",
  tags: Array.isArray(note.tags) ? [...note.tags] : [],
  created: note.created,
  updated: note.updated,
});

const tagsEqual = (a, b) => {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
};

const isFieldDirty = (local, synced, field) => {
  if (!synced) return true;
  if (field === "tags") return !tagsEqual(local.tags, synced.tags);
  return local[field] !== synced[field];
};

const isDirty = (local, synced) =>
  SAVE_FIELDS.some((f) => isFieldDirty(local, synced, f));

// The server rejects an empty title, and a rejected save takes the body and
// tags down with it. Send the placeholder instead; the field itself stays as
// typed so the user can keep editing it.
const toPayload = (snapshot) => ({
  title: snapshot.title.trim() || "Untitled",
  body: snapshot.body,
  tags: snapshot.tags,
});

const clearTimer = (bucket, id) => {
  if (bucket.current[id]) {
    clearTimeout(bucket.current[id]);
    bucket.current[id] = null;
  }
};

const initialState = {
  byId: {},
  order: [],
  selectedId: null,
  status: {},
  errors: {},
  loading: true,
  globalError: null,
};

const reducer = (state, action) => {
  switch (action.type) {
    case "loadStart":
      return { ...state, loading: true, globalError: null };

    case "loadSuccess": {
      // Anything already held locally wins: a note created while the list
      // request was still out is not in the response and must not vanish.
      const byId = {};
      const order = [];
      for (const note of action.notes) {
        byId[note.id] = state.byId[note.id] ?? note;
        order.push(note.id);
      }
      const localOnly = state.order.filter((id) => !byId[id]);
      for (const id of localOnly) byId[id] = state.byId[id];
      return {
        ...state,
        byId,
        order: [...localOnly, ...order],
        loading: false,
      };
    }

    case "loadError":
      return { ...state, loading: false, globalError: action.message };

    case "select":
      return { ...state, selectedId: action.id };

    case "patchField": {
      const existing = state.byId[action.id];
      if (!existing) return state;
      return {
        ...state,
        byId: {
          ...state.byId,
          [action.id]: { ...existing, [action.field]: action.value },
        },
        status: { ...state.status, [action.id]: action.status ?? "dirty" },
      };
    }

    case "setStatus":
      // A late response for a note that is gone must not leave entries behind.
      if (!state.byId[action.id]) return state;
      return {
        ...state,
        status: { ...state.status, [action.id]: action.status },
        errors:
          action.status === "error"
            ? { ...state.errors, [action.id]: action.message ?? "Save failed" }
            : { ...state.errors, [action.id]: null },
      };

    case "syncTimestamp": {
      const existing = state.byId[action.id];
      if (!existing) return state;
      return {
        ...state,
        byId: {
          ...state.byId,
          [action.id]: { ...existing, updated: action.updated },
        },
      };
    }

    case "noteCreated": {
      const { note } = action;
      return {
        ...state,
        byId: { ...state.byId, [note.id]: note },
        order: [note.id, ...state.order.filter((id) => id !== note.id)],
        selectedId: note.id,
        globalError: null,
      };
    }

    case "noteDeleted": {
      const { [action.id]: _drop, ...byId } = state.byId;
      const { [action.id]: _s, ...status } = state.status;
      const { [action.id]: _e, ...errors } = state.errors;
      return {
        ...state,
        byId,
        order: state.order.filter((id) => id !== action.id),
        selectedId: state.selectedId === action.id ? null : state.selectedId,
        status,
        errors,
        globalError: null,
      };
    }

    case "globalError":
      return { ...state, globalError: action.message };

    default:
      return state;
  }
};

export const useJournal = () => {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Server-confirmed values, off the React tree to avoid re-renders.
  const syncedRef = useRef({});

  // Per-note save coordination.
  const debounceTimerRef = useRef({});
  const savingDelayTimerRef = useRef({});
  const savedFadeTimerRef = useRef({});
  // id -> promise of the save currently on the wire (never rejects).
  const inflightRef = useRef({});
  // Notes with a delete confirmed but not yet settled; nothing may save them.
  const deletingRef = useRef(new Set());
  const disposedRef = useRef(false);
  const localByIdRef = useRef({});
  const stateRef = useRef(state);
  stateRef.current = state;

  const setStatusWithFade = useCallback((id, status) => {
    if (disposedRef.current) return;
    dispatch({ type: "setStatus", id, status });
    clearTimer(savedFadeTimerRef, id);
    if (status === "saved") {
      savedFadeTimerRef.current[id] = setTimeout(() => {
        savedFadeTimerRef.current[id] = null;
        if (stateRef.current.status[id] === "saved") {
          dispatch({ type: "setStatus", id, status: "idle" });
        }
      }, SAVED_FADE_MS);
    }
  }, []);

  const performCommit = useCallback(
    (id) => {
      // A save is already on the wire; it re-checks for newer edits when it
      // lands, so hand back the same promise rather than racing it.
      if (inflightRef.current[id]) return inflightRef.current[id];

      const local = localByIdRef.current[id];
      if (!local || deletingRef.current.has(id)) return Promise.resolve();
      if (!isDirty(local, syncedRef.current[id])) {
        if (stateRef.current.status[id] === "dirty") {
          setStatusWithFade(id, "idle");
        }
        return Promise.resolve();
      }

      const snapshot = {
        title: local.title,
        body: local.body,
        tags: [...local.tags],
      };

      const run = (async () => {
        // Show "Saving..." only if the request takes longer than the threshold.
        clearTimer(savingDelayTimerRef, id);
        if (!disposedRef.current) {
          savingDelayTimerRef.current[id] = setTimeout(() => {
            savingDelayTimerRef.current[id] = null;
            if (inflightRef.current[id]) {
              dispatch({ type: "setStatus", id, status: "saving" });
            }
          }, SAVING_INDICATOR_DELAY_MS);
        }

        let failure = null;
        try {
          const response = await apiUpdate(id, toPayload(snapshot));
          syncedRef.current[id] = {
            ...snapshot,
            created: response.created,
            updated: response.updated,
          };
          dispatch({ type: "syncTimestamp", id, updated: response.updated });
        } catch (err) {
          failure = err;
        }

        clearTimer(savingDelayTimerRef, id);
        inflightRef.current[id] = null;

        // Deleted (or being deleted) while the request was out, or the page
        // is gone: there is no note left to report on. The unmount cleanup
        // sends any remaining edits itself.
        const latest = localByIdRef.current[id];
        if (!latest || deletingRef.current.has(id) || disposedRef.current) {
          return;
        }

        if (failure) {
          dispatch({
            type: "setStatus",
            id,
            status: "error",
            message: failure.message,
          });
          return;
        }

        if (isDirty(latest, syncedRef.current[id])) {
          setStatusWithFade(id, "dirty");
          clearTimer(debounceTimerRef, id);
          debounceTimerRef.current[id] = setTimeout(() => {
            debounceTimerRef.current[id] = null;
            performCommit(id);
          }, SAVE_DEBOUNCE_MS);
        } else {
          setStatusWithFade(id, "saved");
        }
      })();

      inflightRef.current[id] = run;
      return run;
    },
    [setStatusWithFade],
  );

  const scheduleCommit = useCallback(
    (id) => {
      clearTimer(debounceTimerRef, id);
      debounceTimerRef.current[id] = setTimeout(() => {
        debounceTimerRef.current[id] = null;
        performCommit(id);
      }, SAVE_DEBOUNCE_MS);
    },
    [performCommit],
  );

  const setField = useCallback(
    (id, field, value) => {
      const existing = localByIdRef.current[id];
      if (!existing) return;
      const next = { ...existing, [field]: value };
      localByIdRef.current[id] = next;
      const synced = syncedRef.current[id];
      const dirty = isDirty(next, synced);
      dispatch({
        type: "patchField",
        id,
        field,
        value,
        status: dirty ? "dirty" : "idle",
      });
      if (dirty) {
        scheduleCommit(id);
      } else {
        clearTimer(debounceTimerRef, id);
      }
    },
    [scheduleCommit],
  );

  const creatingRef = useRef(false);

  const flushNow = useCallback(
    async (id) => {
      clearTimer(debounceTimerRef, id);
      if (inflightRef.current[id]) {
        // An older snapshot is on the wire. Let it land first, then send the
        // rest now: two overlapping PUTs could be applied in either order.
        await inflightRef.current[id];
        clearTimer(debounceTimerRef, id);
      }
      return performCommit(id);
    },
    [performCommit],
  );

  // Initial load.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      dispatch({ type: "loadStart" });
      try {
        const list = await apiList();
        if (cancelled) return;
        const normalized = list.map(noteFromServer);
        for (const note of normalized) {
          // Created locally while the list was loading; keep that copy.
          if (localByIdRef.current[note.id]) continue;
          syncedRef.current[note.id] = { ...note };
          localByIdRef.current[note.id] = { ...note };
        }
        dispatch({ type: "loadSuccess", notes: normalized });
      } catch (err) {
        if (!cancelled) dispatch({ type: "loadError", message: err.message });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Cleanup on unmount: clear all timers and send whatever is still unsaved.
  // flushNow queues behind a save that is already in flight, so an older
  // snapshot can never land after the final one.
  useEffect(() => {
    disposedRef.current = false;
    // Only ever mutated in place, so this is the same object at cleanup.
    const localById = localByIdRef.current;
    return () => {
      disposedRef.current = true;
      for (const bucket of [
        debounceTimerRef,
        savingDelayTimerRef,
        savedFadeTimerRef,
      ]) {
        for (const id of Object.keys(bucket.current)) {
          clearTimer(bucket, id);
        }
      }
      for (const id of Object.keys(localById)) {
        flushNow(id);
      }
    };
  }, [flushNow]);

  // ---- Actions exposed to UI ----

  const select = useCallback((id) => {
    dispatch({ type: "select", id });
  }, []);

  const create = useCallback(async () => {
    // A double-click would otherwise create two notes.
    if (creatingRef.current) return null;
    creatingRef.current = true;
    try {
      const created = await apiCreate({
        title: "Untitled",
        body: "",
        tags: [],
      });
      const note = noteFromServer(created);
      syncedRef.current[note.id] = { ...note };
      localByIdRef.current[note.id] = { ...note };
      dispatch({ type: "noteCreated", note });
      return note;
    } catch (err) {
      dispatch({ type: "globalError", message: err.message });
      return null;
    } finally {
      creatingRef.current = false;
    }
  }, []);

  const remove = useCallback(
    async (id) => {
      const note = stateRef.current.byId[id];
      if (!note || deletingRef.current.has(id)) return false;
      const confirmed = window.confirm(
        `Delete "${note.title.trim() || "Untitled"}"? This cannot be undone.`,
      );
      if (!confirmed) return false;
      // From here on nothing may save this note: a save reaching the server
      // after the delete would write the file straight back.
      deletingRef.current.add(id);
      clearTimer(debounceTimerRef, id);
      clearTimer(savingDelayTimerRef, id);
      clearTimer(savedFadeTimerRef, id);
      try {
        // That includes a save already on the wire: let it land first.
        await inflightRef.current[id];
        await apiDelete(id);
        delete syncedRef.current[id];
        delete localByIdRef.current[id];
        deletingRef.current.delete(id);
        dispatch({ type: "noteDeleted", id });
        return true;
      } catch (err) {
        deletingRef.current.delete(id);
        dispatch({ type: "globalError", message: err.message });
        // The note is still here, so pick its unsaved edits back up.
        if (isDirty(localByIdRef.current[id], syncedRef.current[id])) {
          scheduleCommit(id);
        } else {
          setStatusWithFade(id, "idle");
        }
        return false;
      }
    },
    [scheduleCommit, setStatusWithFade],
  );

  const retry = useCallback(
    (id) => {
      flushNow(id);
    },
    [flushNow],
  );

  const dismissError = useCallback(() => {
    dispatch({ type: "globalError", message: null });
  }, []);

  return {
    state,
    actions: {
      select,
      create,
      remove,
      retry,
      setField,
      flushNow,
      dismissError,
    },
  };
};
