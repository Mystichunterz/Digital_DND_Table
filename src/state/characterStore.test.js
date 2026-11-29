import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  defineSlice,
  flushCharacterStore,
  getCharacterDocument,
  getCharacterStoreStatus,
  loadCharacterStore,
  mergeIntoCharacterDocument,
  readSlice,
  resetCharacterStoreForTests,
  setCharacterStorePersistence,
  setCharacterStoreSaveObserver,
  subscribeCharacterStore,
  writeSlice,
} from "./characterStore";

const counterSlice = defineSlice({
  key: "counter",
  sanitize: (raw) =>
    Number.isFinite(raw?.count) ? { count: raw.count } : { count: 0 },
});

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status });

const patchBodies = () =>
  fetch.mock.calls
    .filter(([, init]) => init?.method === "PATCH")
    .map(([, init]) => JSON.parse(init.body));

describe("characterStore", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("loading", () => {
    beforeEach(() => {
      resetCharacterStoreForTests({ ready: false });
    });

    it("loads the saved document once", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve(json({ counter: { count: 4 } }))),
      );

      expect(getCharacterStoreStatus().status).toBe("idle");
      const first = loadCharacterStore();
      const second = loadCharacterStore();
      expect(second).toBe(first);
      await first;

      expect(getCharacterStoreStatus()).toEqual({
        status: "ready",
        offline: false,
      });
      expect(readSlice(counterSlice)).toEqual({ count: 4 });
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(fetch).toHaveBeenCalledWith("/api/state/default");
    });

    it("treats an empty document (or an old server's 404) as nothing saved", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve(json({}))),
      );
      await loadCharacterStore();
      expect(getCharacterDocument()).toEqual({});
      expect(getCharacterStoreStatus().offline).toBe(false);

      resetCharacterStoreForTests({ ready: false });
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve(new Response("", { status: 404 }))),
      );
      await loadCharacterStore();
      expect(getCharacterStoreStatus()).toEqual({
        status: "ready",
        offline: false,
      });
    });

    it("goes offline — and stops writing — when the load fails", async () => {
      vi.useFakeTimers();
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
      );
      setCharacterStorePersistence(true);

      await loadCharacterStore();
      expect(getCharacterStoreStatus()).toEqual({
        status: "ready",
        offline: true,
      });

      // Edits still work in memory…
      writeSlice(counterSlice, { count: 9 });
      expect(readSlice(counterSlice)).toEqual({ count: 9 });

      // …but never reach the server, where they could overwrite saved
      // state the app never saw.
      await vi.advanceTimersByTimeAsync(2000);
      expect(patchBodies()).toEqual([]);
    });

    it("goes offline on a server error rather than assuming nothing is saved", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve(new Response("", { status: 500 }))),
      );
      await loadCharacterStore();
      expect(getCharacterStoreStatus().offline).toBe(true);
    });
  });

  describe("slices", () => {
    it("sanitises what was saved and returns the default for nothing", () => {
      expect(readSlice(counterSlice)).toEqual({ count: 0 });

      resetCharacterStoreForTests({ document: { counter: { count: 7 } } });
      expect(readSlice(counterSlice)).toEqual({ count: 7 });

      resetCharacterStoreForTests({ document: { counter: "garbage" } });
      expect(readSlice(counterSlice)).toEqual({ count: 0 });
    });

    it("returns the same object until the slice changes", () => {
      const first = readSlice(counterSlice);
      expect(readSlice(counterSlice)).toBe(first);

      writeSlice(counterSlice, { count: 1 });
      expect(readSlice(counterSlice)).not.toBe(first);
    });

    it("applies updater functions against the latest value", () => {
      const bump = (current) => ({ count: current.count + 1 });
      writeSlice(counterSlice, bump);
      writeSlice(counterSlice, bump);
      writeSlice(counterSlice, bump);
      expect(readSlice(counterSlice)).toEqual({ count: 3 });
    });

    it("notifies subscribers on a change, not on a no-op", () => {
      const listener = vi.fn();
      const unsubscribe = subscribeCharacterStore(listener);

      writeSlice(counterSlice, { count: 2 });
      expect(listener).toHaveBeenCalledTimes(1);

      writeSlice(counterSlice, (current) => current);
      expect(listener).toHaveBeenCalledTimes(1);

      unsubscribe();
      writeSlice(counterSlice, { count: 3 });
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("requires a key and a sanitiser", () => {
      expect(() => defineSlice({ sanitize: () => 1 })).toThrow(/key/);
      expect(() => defineSlice({ key: "x" })).toThrow(/sanitize/);
    });
  });

  describe("saving", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      resetCharacterStoreForTests({ persist: true });
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve(json({ ok: true }))),
      );
    });

    it("sends one debounced PATCH with just the slices that changed", async () => {
      writeSlice(counterSlice, { count: 1 });
      writeSlice(counterSlice, { count: 2 });
      expect(patchBodies()).toEqual([]);

      await vi.advanceTimersByTimeAsync(500);
      expect(patchBodies()).toEqual([{ counter: { count: 2 } }]);

      // Nothing new to say.
      await vi.advanceTimersByTimeAsync(2000);
      expect(patchBodies()).toHaveLength(1);
    });

    it("flushes immediately on request", async () => {
      writeSlice(counterSlice, { count: 5 });
      await flushCharacterStore();
      expect(patchBodies()).toEqual([{ counter: { count: 5 } }]);
    });

    it("reports saves to the observer and retries a failed slice with the next change", async () => {
      const observer = { begin: vi.fn(), end: vi.fn() };
      const stopObserving = setCharacterStoreSaveObserver(observer);
      fetch.mockImplementationOnce(() =>
        Promise.resolve(new Response("", { status: 500 })),
      );

      writeSlice(counterSlice, { count: 1 });
      await flushCharacterStore();
      expect(observer.begin).toHaveBeenCalledTimes(1);
      expect(observer.end).toHaveBeenLastCalledWith(
        expect.objectContaining({ ok: false }),
      );

      // The failed slice is still unsaved: the next flush sends it.
      await flushCharacterStore();
      expect(observer.end).toHaveBeenLastCalledWith({ ok: true });
      expect(patchBodies()).toEqual([
        { counter: { count: 1 } },
        { counter: { count: 1 } },
      ]);

      stopObserving();
    });

    it("writes nothing once persistence is switched off", async () => {
      writeSlice(counterSlice, { count: 1 });
      setCharacterStorePersistence(false);
      await vi.advanceTimersByTimeAsync(2000);
      await flushCharacterStore();
      expect(patchBodies()).toEqual([]);
    });

    it("records writes made by other code paths without re-sending them", async () => {
      mergeIntoCharacterDocument({ counter: { count: 12 } });
      expect(readSlice(counterSlice)).toEqual({ count: 12 });
      await vi.advanceTimersByTimeAsync(2000);
      expect(patchBodies()).toEqual([]);
    });
  });
});
