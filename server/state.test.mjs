// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nextMillisecond, startTestServer } from "./test-utils.mjs";

let api;

beforeEach(async () => {
  api = await startTestServer();
});

afterEach(async () => {
  await api.stop();
});

// Ids the character-id pattern must refuse, as they would appear in a URL.
const INVALID_CHARACTER_IDS = [
  "has%20space",
  "dot.ted",
  "semi%3Bcolon",
  "..%2F..%2Fetc",
  "a".repeat(65),
];

describe("GET /api/state/:characterId", () => {
  it("responds 200 with an empty object when nothing is saved yet", async () => {
    const response = await api.get("/api/state/default");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({});
  });

  it("returns the document that was saved", async () => {
    const state = { hp: { current: 31, max: 44 }, conditions: ["blessed"] };

    await api.put("/api/state/default", state);

    const response = await api.get("/api/state/default");
    expect(response.status).toBe(200);
    expect(response.body).toEqual(state);
  });

  it("keeps characters separate", async () => {
    await api.put("/api/state/sariel", { hp: 10 });
    await api.put("/api/state/thorn_2", { hp: 20 });

    expect((await api.get("/api/state/sariel")).body).toEqual({ hp: 10 });
    expect((await api.get("/api/state/thorn_2")).body).toEqual({ hp: 20 });
  });

  it.each(INVALID_CHARACTER_IDS)("rejects the id %s with 400", async (id) => {
    const response = await api.get(`/api/state/${id}`);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid character id." });
  });

  it("accepts an id of the maximum length", async () => {
    const response = await api.get(`/api/state/${"a".repeat(64)}`);

    expect(response.status).toBe(200);
  });
});

describe("PUT /api/state/:characterId", () => {
  it("replaces the whole document", async () => {
    await api.put("/api/state/default", { hp: 10, gold: 5 });

    const response = await api.put("/api/state/default", { hp: 7 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
    expect((await api.get("/api/state/default")).body).toEqual({ hp: 7 });
  });

  it.each(INVALID_CHARACTER_IDS)("rejects the id %s with 400", async (id) => {
    const response = await api.put(`/api/state/${id}`, { hp: 1 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid character id." });
  });

  it("rejects an array body", async () => {
    const response = await api.put("/api/state/default", [1, 2, 3]);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Body must be a JSON object." });
  });

  it.each(['"just a string"', "42", "null", "true"])(
    "rejects the JSON primitive %s",
    async (body) => {
      const response = await api.request("PUT", "/api/state/default", {
        body,
        headers: { "Content-Type": "application/json" },
      });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: expect.any(String) });
    },
  );

  it("rejects a missing body", async () => {
    const response = await api.request("PUT", "/api/state/default");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Body must be a JSON object." });
  });

  it("rejects a body that is not sent as JSON", async () => {
    const response = await api.request("PUT", "/api/state/default", {
      body: '{"hp":1}',
      headers: { "Content-Type": "text/plain" },
    });

    expect(response.status).toBe(400);
    expect((await api.get("/api/state/default")).body).toEqual({});
  });
});

describe("PATCH /api/state/:characterId", () => {
  it("merges top-level keys and replaces nested values wholesale", async () => {
    await api.put("/api/state/default", {
      hp: { current: 31, max: 44 },
      gold: 5,
      slots: [1, 2],
    });

    const response = await api.patch("/api/state/default", {
      hp: { current: 12 },
      slots: [],
      inspiration: true,
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
    expect((await api.get("/api/state/default")).body).toEqual({
      // Shallow: the old hp.max is gone, not merged in.
      hp: { current: 12 },
      gold: 5,
      slots: [],
      inspiration: true,
    });
  });

  it("creates the document when the character has none", async () => {
    await api.patch("/api/state/newcomer", { gold: 3 });

    expect((await api.get("/api/state/newcomer")).body).toEqual({ gold: 3 });
  });

  it("can set a key to null without removing it", async () => {
    await api.put("/api/state/default", { target: "goblin" });
    await api.patch("/api/state/default", { target: null });

    expect((await api.get("/api/state/default")).body).toEqual({
      target: null,
    });
  });

  it("rejects invalid ids and non-object bodies", async () => {
    const badId = await api.patch("/api/state/dot.ted", { hp: 1 });
    const array = await api.patch("/api/state/default", ["hp"]);
    const missing = await api.request("PATCH", "/api/state/default");

    expect(badId.status).toBe(400);
    expect(badId.body).toEqual({ message: "Invalid character id." });
    expect(array.status).toBe(400);
    expect(array.body).toEqual({ message: "Body must be a JSON object." });
    expect(missing.status).toBe(400);
  });
});

describe("DELETE /api/state/:characterId", () => {
  it("removes the character's state and its moodboard snapshots", async () => {
    await api.put("/api/state/default", { moodboard: { items: ["a"] } });
    await api.post("/api/state/default/moodboard/snapshots", { label: "one" });
    await api.post("/api/state/default/moodboard/snapshots", { label: "two" });

    const response = await api.delete("/api/state/default");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
    expect((await api.get("/api/state/default")).body).toEqual({});
    expect(
      (await api.get("/api/state/default/moodboard/snapshots")).body,
    ).toEqual({ snapshots: [] });
    expect((await api.get("/api/characters")).body).toEqual({
      characters: [],
    });
  });

  it("leaves other characters and their snapshots alone", async () => {
    await api.put("/api/state/doomed", { moodboard: { items: [] } });
    await api.put("/api/state/kept", { moodboard: { items: ["x"] } });
    await api.post("/api/state/doomed/moodboard/snapshots", {});
    await api.post("/api/state/kept/moodboard/snapshots", { label: "safe" });

    await api.delete("/api/state/doomed");

    expect((await api.get("/api/state/kept")).body).toEqual({
      moodboard: { items: ["x"] },
    });
    const kept = await api.get("/api/state/kept/moodboard/snapshots");
    expect(kept.body.snapshots).toHaveLength(1);
    expect(kept.body.snapshots[0].label).toBe("safe");
  });

  it("responds 404 when the character has no state", async () => {
    const response = await api.delete("/api/state/nobody");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: expect.any(String) });
  });

  it("responds 404 the second time", async () => {
    await api.put("/api/state/default", { hp: 1 });

    expect((await api.delete("/api/state/default")).status).toBe(200);
    expect((await api.delete("/api/state/default")).status).toBe(404);
  });

  it("rejects an invalid id with 400", async () => {
    const response = await api.delete("/api/state/dot.ted");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid character id." });
  });
});

describe("GET /api/characters", () => {
  it("is an empty list on a fresh database", async () => {
    const response = await api.get("/api/characters");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ characters: [] });
  });

  it("lists every character, most recently updated first", async () => {
    const before = Date.now();
    await api.put("/api/state/first", { sheet: { name: "Sariel" } });
    await nextMillisecond();
    await api.put("/api/state/second", { sheet: { name: "Thorn" } });
    await nextMillisecond();
    await api.put("/api/state/third", { sheet: { name: "Wren" } });
    await nextMillisecond();
    // Touching the oldest one moves it to the front.
    await api.patch("/api/state/first", { hp: 3 });
    const after = Date.now();

    const { characters } = (await api.get("/api/characters")).body;

    expect(characters.map(({ id, name }) => ({ id, name }))).toEqual([
      { id: "first", name: "Sariel" },
      { id: "third", name: "Wren" },
      { id: "second", name: "Thorn" },
    ]);
    for (const character of characters) {
      expect(Object.keys(character).sort()).toEqual([
        "id",
        "name",
        "updatedAt",
      ]);
      expect(Number.isInteger(character.updatedAt)).toBe(true);
      expect(character.updatedAt).toBeGreaterThanOrEqual(before);
      expect(character.updatedAt).toBeLessThanOrEqual(after);
    }
  });

  it.each([
    ["no sheet", { hp: 1 }],
    ["a sheet without a name", { sheet: { level: 5 } }],
    ["an empty name", { sheet: { name: "" } }],
    ["a numeric name", { sheet: { name: 7 } }],
    ["a null name", { sheet: { name: null } }],
    ["an object name", { sheet: { name: { first: "Sariel" } } }],
    ["a sheet that is not an object", { sheet: "Sariel" }],
    ["a name outside the sheet", { name: "Sariel" }],
  ])("reports a null name for %s", async (_label, state) => {
    await api.put("/api/state/default", state);

    const { characters } = (await api.get("/api/characters")).body;

    expect(characters).toEqual([
      { id: "default", name: null, updatedAt: expect.any(Number) },
    ]);
  });

  it("returns the name exactly as stored", async () => {
    const name = 'Sariel "the Quiet" O’Rhiannon \u{1F409}';
    await api.put("/api/state/default", { sheet: { name } });

    const { characters } = (await api.get("/api/characters")).body;

    expect(characters[0].name).toBe(name);
  });
});

describe("moodboard snapshots", () => {
  const SNAPSHOTS = "/api/state/default/moodboard/snapshots";

  const saveMoodboard = (items) =>
    api.patch("/api/state/default", { moodboard: { items } });

  describe("POST", () => {
    it("copies the saved moodboard into a snapshot", async () => {
      await saveMoodboard(["a", "b", "c"]);
      const before = Date.now();

      const response = await api.post(SNAPSHOTS, { label: "Before the heist" });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        id: expect.any(Number),
        label: "Before the heist",
        itemCount: 3,
        createdAt: expect.any(Number),
      });
      expect(response.body.createdAt).toBeGreaterThanOrEqual(before);
    });

    it("trims the label, caps it at 120 characters and stores a blank one as null", async () => {
      await saveMoodboard([]);

      const padded = await api.post(SNAPSHOTS, { label: "  spaced  " });
      const long = await api.post(SNAPSHOTS, { label: "x".repeat(300) });
      const blank = await api.post(SNAPSHOTS, { label: "   " });
      const missing = await api.post(SNAPSHOTS, {});
      const bodiless = await api.request("POST", SNAPSHOTS);

      expect(padded.body.label).toBe("spaced");
      expect(long.body.label).toBe("x".repeat(120));
      expect(blank.body.label).toBeNull();
      expect(missing.body.label).toBeNull();
      expect(bodiless.status).toBe(201);
      expect(bodiless.body.label).toBeNull();
    });

    it("counts zero items when the moodboard has no item list", async () => {
      await api.patch("/api/state/default", { moodboard: { theme: "dusk" } });

      const response = await api.post(SNAPSHOTS, {});

      expect(response.status).toBe(201);
      expect(response.body.itemCount).toBe(0);
    });

    it("responds 404 when the character has no saved state", async () => {
      const response = await api.post(SNAPSHOTS, { label: "nothing" });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        message: "No saved state for this character.",
      });
    });

    it("responds 404 when the saved state has no moodboard", async () => {
      await api.put("/api/state/default", { hp: 10 });

      const response = await api.post(SNAPSHOTS, { label: "nothing" });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        message: "No moodboard found in saved state.",
      });
    });

    it("rejects an invalid character id", async () => {
      const response = await api.post(
        "/api/state/dot.ted/moodboard/snapshots",
        {},
      );

      expect(response.status).toBe(400);
    });
  });

  describe("GET (list)", () => {
    it("is empty for a character without snapshots, saved or not", async () => {
      const response = await api.get(SNAPSHOTS);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ snapshots: [] });
    });

    it("lists summaries newest first, without the moodboard itself", async () => {
      await saveMoodboard(["a"]);
      const first = (await api.post(SNAPSHOTS, { label: "first" })).body;
      await nextMillisecond();
      await saveMoodboard(["a", "b"]);
      const second = (await api.post(SNAPSHOTS, { label: "second" })).body;

      const response = await api.get(SNAPSHOTS);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ snapshots: [second, first] });
      expect(response.body.snapshots[0]).toEqual({
        id: second.id,
        label: "second",
        itemCount: 2,
        createdAt: second.createdAt,
      });
    });

    it("only lists the requested character's snapshots", async () => {
      await saveMoodboard(["a"]);
      await api.post(SNAPSHOTS, { label: "mine" });
      await api.put("/api/state/other", { moodboard: { items: [] } });
      await api.post("/api/state/other/moodboard/snapshots", {
        label: "theirs",
      });

      const { snapshots } = (await api.get(SNAPSHOTS)).body;

      expect(snapshots.map((snapshot) => snapshot.label)).toEqual(["mine"]);
    });

    it("rejects an invalid character id", async () => {
      const response = await api.get("/api/state/dot.ted/moodboard/snapshots");

      expect(response.status).toBe(400);
    });
  });

  describe("GET (one)", () => {
    it("returns the moodboard as it was when the snapshot was taken", async () => {
      await saveMoodboard(["a", "b"]);
      const created = (await api.post(SNAPSHOTS, { label: "then" })).body;
      await saveMoodboard(["changed"]);

      const response = await api.get(`${SNAPSHOTS}/${created.id}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        ...created,
        moodboard: { items: ["a", "b"] },
      });
    });

    it("responds 404 for an unknown snapshot", async () => {
      const response = await api.get(`${SNAPSHOTS}/999`);

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ message: "Snapshot not found." });
    });

    it("responds 404 for another character's snapshot", async () => {
      await saveMoodboard(["a"]);
      const created = (await api.post(SNAPSHOTS, {})).body;

      const response = await api.get(
        `/api/state/other/moodboard/snapshots/${created.id}`,
      );

      expect(response.status).toBe(404);
    });

    it.each(["abc", "0", "-1", "1.5"])(
      "rejects the snapshot id %s with 400",
      async (snapshotId) => {
        const response = await api.get(`${SNAPSHOTS}/${snapshotId}`);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({ message: "Invalid snapshot id." });
      },
    );
  });

  describe("DELETE", () => {
    it("deletes one snapshot and leaves the rest", async () => {
      await saveMoodboard(["a"]);
      const doomed = (await api.post(SNAPSHOTS, { label: "doomed" })).body;
      const kept = (await api.post(SNAPSHOTS, { label: "kept" })).body;

      const response = await api.delete(`${SNAPSHOTS}/${doomed.id}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ ok: true });
      expect((await api.get(`${SNAPSHOTS}/${doomed.id}`)).status).toBe(404);
      expect((await api.get(SNAPSHOTS)).body).toEqual({ snapshots: [kept] });
    });

    it("responds 404 for an unknown or already deleted snapshot", async () => {
      await saveMoodboard(["a"]);
      const created = (await api.post(SNAPSHOTS, {})).body;
      await api.delete(`${SNAPSHOTS}/${created.id}`);

      expect((await api.delete(`${SNAPSHOTS}/${created.id}`)).status).toBe(404);
      expect((await api.delete(`${SNAPSHOTS}/999`)).status).toBe(404);
    });

    it("will not delete through another character's id", async () => {
      await saveMoodboard(["a"]);
      const created = (await api.post(SNAPSHOTS, {})).body;

      const response = await api.delete(
        `/api/state/other/moodboard/snapshots/${created.id}`,
      );

      expect(response.status).toBe(404);
      expect((await api.get(`${SNAPSHOTS}/${created.id}`)).status).toBe(200);
    });

    it("rejects invalid ids with 400", async () => {
      expect((await api.delete(`${SNAPSHOTS}/abc`)).status).toBe(400);
      expect(
        (await api.delete("/api/state/dot.ted/moodboard/snapshots/1")).status,
      ).toBe(400);
    });
  });
});
