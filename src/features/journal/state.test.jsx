import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useJournal } from "./state";
import {
  deferred,
  failWith,
  installFakeJournalApi,
  makeNote,
} from "./journal.test-utils";

const DEBOUNCE_MS = 500;

// Let pending promise chains and any timers due within `ms` run.
const advance = (ms = 0) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

const mountJournal = async (notes) => {
  const api = installFakeJournalApi(vi, notes);
  const hook = renderHook(() => useJournal());
  await advance();
  return { api, ...hook };
};

describe("useJournal — saving", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps saving the body while the title is empty", async () => {
    const { api, result } = await mountJournal([makeNote("a", { title: "A" })]);

    act(() => {
      result.current.actions.setField("a", "title", "");
      result.current.actions.setField("a", "body", "Met the Baron.");
    });
    await advance(DEBOUNCE_MS);

    const [put] = api.callsOf("PUT");
    expect(put.body).toMatchObject({
      title: "Untitled",
      body: "Met the Baron.",
    });
    expect(api.notes.get("a").body).toBe("Met the Baron.");
    expect(result.current.state.status.a).toBe("saved");
    // The field keeps what the user typed, and is not re-sent in a loop.
    expect(result.current.state.byId.a.title).toBe("");
    await advance(DEBOUNCE_MS * 4);
    expect(api.callsOf("PUT")).toHaveLength(1);
  });

  it("flushNow waits for the save in flight, then sends newer edits at once", async () => {
    const { api, result } = await mountJournal([makeNote("a")]);
    const hold = deferred();
    api.intercept = (call) =>
      call.method === "PUT" && call.body.body === "one"
        ? hold.promise
        : undefined;

    act(() => result.current.actions.setField("a", "body", "one"));
    await advance(DEBOUNCE_MS);
    act(() => result.current.actions.setField("a", "body", "one two"));

    let flushed;
    act(() => {
      flushed = result.current.actions.flushNow("a");
    });
    await advance();
    // Never two PUTs for one note on the wire at the same time.
    expect(api.callsOf("PUT")).toHaveLength(1);

    hold.resolve();
    await act(() => flushed);

    expect(api.callsOf("PUT").map((call) => call.body.body)).toEqual([
      "one",
      "one two",
    ]);
    expect(api.notes.get("a").body).toBe("one two");
  });

  it("on unmount, queues the last edits behind the save in flight", async () => {
    const { api, result, unmount } = await mountJournal([makeNote("a")]);
    const hold = deferred();
    api.intercept = (call) =>
      call.method === "PUT" && call.body.body === "one"
        ? hold.promise
        : undefined;

    act(() => result.current.actions.setField("a", "body", "one"));
    await advance(DEBOUNCE_MS);
    act(() => result.current.actions.setField("a", "body", "one two"));

    unmount();
    await advance();
    expect(api.callsOf("PUT")).toHaveLength(1);

    hold.resolve();
    await advance();
    expect(api.notes.get("a").body).toBe("one two");

    // ...and exactly once: no timer left behind to save it again.
    await advance(DEBOUNCE_MS * 4);
    expect(api.callsOf("PUT")).toHaveLength(2);
  });
});

describe("useJournal — deleting", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("lets a save in flight land before deleting, and ignores its result", async () => {
    const { api, result } = await mountJournal([makeNote("a"), makeNote("b")]);
    const hold = deferred();
    api.intercept = (call) =>
      call.method === "PUT" ? hold.promise : undefined;

    act(() => result.current.actions.setField("a", "body", "draft"));
    await advance(DEBOUNCE_MS);

    let removed;
    act(() => {
      removed = result.current.actions.remove("a");
    });
    await advance();
    // The DELETE must not overtake the PUT, or the PUT re-creates the file.
    expect(api.callsOf("DELETE")).toHaveLength(0);

    hold.resolve();
    await act(async () => {
      expect(await removed).toBe(true);
    });

    expect(api.calls.map((call) => call.method)).toEqual([
      "GET",
      "PUT",
      "DELETE",
    ]);
    expect(api.notes.has("a")).toBe(false);
    expect(result.current.state.order).toEqual(["b"]);
    expect(result.current.state.status).not.toHaveProperty("a");
    expect(result.current.state.errors).not.toHaveProperty("a");
  });

  it("drops a pending auto-save instead of sending it after the delete", async () => {
    const { api, result } = await mountJournal([makeNote("a")]);

    act(() => result.current.actions.setField("a", "body", "draft"));
    await act(() => result.current.actions.remove("a"));
    await advance(DEBOUNCE_MS * 2);

    expect(api.callsOf("PUT")).toHaveLength(0);
    expect(api.notes.has("a")).toBe(false);
  });

  it("keeps the note and resumes its pending save when the delete fails", async () => {
    const { api, result } = await mountJournal([makeNote("a")]);
    api.intercept = (call) =>
      call.method === "DELETE"
        ? failWith(500, "Disk is read-only.")
        : undefined;

    act(() => result.current.actions.setField("a", "body", "draft"));
    await act(async () => {
      expect(await result.current.actions.remove("a")).toBe(false);
    });

    expect(result.current.state.order).toEqual(["a"]);
    expect(result.current.state.globalError).toBe("Disk is read-only.");

    await advance(DEBOUNCE_MS);
    expect(api.notes.get("a").body).toBe("draft");
  });
});

describe("useJournal — loading and errors", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps a note created while the list is still loading", async () => {
    const api = installFakeJournalApi(vi, [makeNote("a")]);
    const hold = deferred();
    // The list was read before the new note existed.
    api.intercept = async (call) => {
      if (call.method !== "GET") return undefined;
      const stale = new Response(
        JSON.stringify({ notes: [...api.notes.values()] }),
      );
      await hold.promise;
      return stale;
    };

    const { result } = renderHook(() => useJournal());
    await advance();
    await act(() => result.current.actions.create());
    hold.resolve();
    await advance();

    expect(result.current.state.order).toEqual(["new-1", "a"]);
    expect(result.current.state.selectedId).toBe("new-1");

    // It is still editable: the save bookkeeping survived the load too.
    act(() => result.current.actions.setField("new-1", "body", "hello"));
    await advance(DEBOUNCE_MS);
    expect(api.notes.get("new-1").body).toBe("hello");
  });

  it("clears the error banner once the next create succeeds", async () => {
    const { api, result } = await mountJournal([]);
    api.intercept = (call) =>
      call.method === "POST" ? failWith(500, "Server is down.") : undefined;

    await act(() => result.current.actions.create());
    expect(result.current.state.globalError).toBe("Server is down.");

    api.intercept = null;
    await act(() => result.current.actions.create());
    expect(result.current.state.globalError).toBeNull();
  });
});
