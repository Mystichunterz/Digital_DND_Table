// @vitest-environment node
import fs from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { registerBackupRoutes } from "./backup.mjs";
import {
  createClient,
  createRecordingLogger,
  listen,
  nextMillisecond,
  startTestServer,
} from "./test-utils.mjs";

const BACKUP = "/api/backup";
const RESTORE = "/api/backup/restore";
const NOTES = "/api/journal/notes";

const servers = [];

const startServer = async () => {
  const server = await startTestServer();
  servers.push(server);
  return server;
};

let api;

beforeEach(async () => {
  api = await startServer();
});

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.stop()));
});

const emptyBackup = (overrides = {}) => ({
  format: "digital-dnd-table-backup",
  version: 1,
  exportedAt: "2026-01-01T00:00:00.000Z",
  characters: [],
  moodboardSnapshots: [],
  notes: [],
  ...overrides,
});

// Two characters (one with snapshots, labelled and not) and two notes.
const seedWorld = async (server) => {
  await server.put("/api/state/sariel", {
    sheet: { name: "Sariel" },
    hp: { current: 31, max: 44 },
    moodboard: { items: [{ id: "a", src: "data:image/png;base64,AAAA" }] },
  });
  await server.post("/api/state/sariel/moodboard/snapshots", {
    label: "Act one",
  });
  await nextMillisecond();
  await server.patch("/api/state/sariel", {
    moodboard: { items: [{ id: "a" }, { id: "b" }] },
  });
  await server.post("/api/state/sariel/moodboard/snapshots", {});
  await nextMillisecond();
  await server.put("/api/state/thorn", { sheet: { name: "Thorn" } });

  const first = await server.post(NOTES, {
    title: "Session One",
    body: '---\nA rule, then text with "quotes" and \u00fcml\u00e4uts.\n',
    tags: ["recap"],
  });
  const second = await server.post(NOTES, { title: "Loose ends" });

  return { noteIds: [first.body.id, second.body.id].sort() };
};

const snapshotsOf = async (server, characterId) =>
  (await server.get(`/api/state/${characterId}/moodboard/snapshots`)).body
    .snapshots;

// Everything a backup is meant to preserve, read back through the API.
const describeWorld = async (server) => {
  const characters = (await server.get("/api/characters")).body.characters;
  const world = { characters, states: {}, snapshots: {} };

  for (const { id } of characters) {
    world.states[id] = (await server.get(`/api/state/${id}`)).body;
    world.snapshots[id] = [];

    for (const summary of await snapshotsOf(server, id)) {
      const { id: _id, ...snapshot } = (
        await server.get(`/api/state/${id}/moodboard/snapshots/${summary.id}`)
      ).body;
      // Row ids are not part of a backup; everything else is.
      world.snapshots[id].push(snapshot);
    }
  }

  world.notes = (await server.get(`${NOTES}?include=body`)).body.notes;
  return world;
};

const wipe = async (server) => {
  for (const { id } of (await server.get("/api/characters")).body.characters) {
    await server.delete(`/api/state/${id}`);
  }
  for (const { id } of (await server.get(NOTES)).body.notes) {
    await server.delete(`${NOTES}/${id}`);
  }
};

describe("GET /api/backup", () => {
  it("is offered as a dated JSON download", async () => {
    const response = await api.get(BACKUP);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^application\/json/);
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="dnd-table-backup-\d{4}-\d{2}-\d{2}\.json"$/,
    );
  });

  it("is a well-formed, empty document on a fresh install", async () => {
    const before = Date.now();

    const { body } = await api.get(BACKUP);

    expect(body).toEqual({
      format: "digital-dnd-table-backup",
      version: 1,
      exportedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/),
      characters: [],
      moodboardSnapshots: [],
      notes: [],
    });
    expect(Object.keys(body)).toEqual([
      "format",
      "version",
      "exportedAt",
      "characters",
      "moodboardSnapshots",
      "notes",
    ]);
    expect(Date.parse(body.exportedAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(body.exportedAt)).toBeLessThanOrEqual(Date.now());
  });

  it("contains every character, snapshot and note", async () => {
    const { noteIds } = await seedWorld(api);
    const listed = (await api.get("/api/characters")).body.characters;
    const updatedAt = Object.fromEntries(
      listed.map((character) => [character.id, character.updatedAt]),
    );
    const snapshots = await snapshotsOf(api, "sariel");

    const { body } = await api.get(BACKUP);

    expect(body.characters).toEqual([
      {
        id: "sariel",
        updatedAt: updatedAt.sariel,
        state: (await api.get("/api/state/sariel")).body,
      },
      {
        id: "thorn",
        updatedAt: updatedAt.thorn,
        state: { sheet: { name: "Thorn" } },
      },
    ]);
    // Oldest first; the list route reports newest first.
    expect(body.moodboardSnapshots).toEqual([
      {
        characterId: "sariel",
        label: "Act one",
        itemCount: 1,
        createdAt: snapshots[1].createdAt,
        moodboard: { items: [{ id: "a", src: "data:image/png;base64,AAAA" }] },
      },
      {
        characterId: "sariel",
        label: null,
        itemCount: 2,
        createdAt: snapshots[0].createdAt,
        moodboard: { items: [{ id: "a" }, { id: "b" }] },
      },
    ]);
    expect(body.notes.map((note) => note.id)).toEqual(noteIds);
    for (const note of body.notes) {
      expect(Object.keys(note)).toEqual(["id", "markdown"]);
      // The raw file, front matter included.
      expect(note.markdown).toBe(
        await fs.readFile(
          path.join(api.paths.notesDir, `${note.id}.md`),
          "utf8",
        ),
      );
      expect(note.markdown).toMatch(/^---\nid: /);
    }
  });

  it("leaves out note files it could never restore, with a warning", async () => {
    await api.post(NOTES, { title: "Proper" });
    await fs.writeFile(
      path.join(api.paths.notesDir, "Not A Valid Id.md"),
      "stray\n",
    );

    const { body } = await api.get(BACKUP);

    expect(body.notes).toHaveLength(1);
    expect(body.notes[0].id).toMatch(/^proper-/);
    expect(api.logger.calls.warn).toHaveLength(1);
    expect(api.logger.calls.warn[0][0]).toContain("Not A Valid Id.md");
  });

  it("stays valid JSON when a stored document is corrupt", async () => {
    await api.put("/api/state/sound", { hp: 12, moodboard: { items: [] } });
    await api.post("/api/state/sound/moodboard/snapshots", { label: "ok" });
    // Rows no API route could have written.
    const db = new Database(path.join(api.paths.dataDir, "state.db"));
    db.prepare(
      "INSERT INTO character_state (character_id, state_json, updated_at) VALUES (?, ?, ?)",
    ).run("corrupt", '{"hp": ', 1);
    db.prepare(
      "INSERT INTO character_state (character_id, state_json, updated_at) VALUES (?, ?, ?)",
    ).run("listy", "[1, 2]", 2);
    db.prepare(
      "INSERT INTO moodboard_snapshots (character_id, label, moodboard_json, item_count, created_at) VALUES (?, ?, ?, ?, ?)",
    ).run("sound", "torn", '{"items": [', 0, 3);
    db.close();

    const response = await api.get(BACKUP);

    expect(response.status).toBe(200);
    expect(response.body.characters.map((entry) => entry.id)).toEqual([
      "sound",
    ]);
    expect(
      response.body.moodboardSnapshots.map((entry) => entry.label),
    ).toEqual(["ok"]);
    const warnings = api.logger.calls.warn.map(([message]) => message);
    expect(warnings).toHaveLength(3);
    expect(warnings.join("\n")).toMatch(
      /"corrupt"[\s\S]*"listy"[\s\S]*"sound"/,
    );
    // The character list copes with the same rows.
    expect((await api.get("/api/characters")).body.characters).toEqual([
      { id: "sound", name: null, updatedAt: expect.any(Number) },
      { id: "listy", name: null, updatedAt: 2 },
      { id: "corrupt", name: null, updatedAt: 1 },
    ]);
  });

  it("answers with an ordinary 500 when the export cannot start", async () => {
    // A file where the notes directory should be.
    await fs.rm(api.paths.notesDir, { recursive: true });
    await fs.writeFile(api.paths.notesDir, "not a directory");

    const response = await api.get(BACKUP);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: "Internal server error." });
    expect(response.headers.get("content-disposition")).toBeNull();
    expect(api.logger.calls.error).toHaveLength(1);
  });

  it("cuts the download short when the export fails part-way", async () => {
    const logger = createRecordingLogger();
    const app = express();
    registerBackupRoutes(app, {
      logger,
      restore: async () => ({}),
      exportChunks: async function* () {
        yield '{"format":"digital-dnd-table-backup","characters":[';
        throw new Error("disk went away");
      },
    });
    const server = await listen(app);

    try {
      // No way to turn a started 200 into an error, so the body must not
      // arrive looking complete.
      await expect(createClient(server.baseUrl).get(BACKUP)).rejects.toThrow();
      expect(logger.calls.error).toHaveLength(1);
      expect(logger.calls.error[0][1].message).toBe("disk went away");
    } finally {
      await server.stop();
    }
  });
});

describe("POST /api/backup/restore", () => {
  it("brings a wiped install back to what was exported", async () => {
    await seedWorld(api);
    const before = await describeWorld(api);
    const backup = (await api.get(BACKUP)).body;

    await wipe(api);
    expect(await describeWorld(api)).toEqual({
      characters: [],
      states: {},
      snapshots: {},
      notes: [],
    });

    const response = await api.post(RESTORE, backup);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ok: true,
      restored: { characters: 2, snapshots: 2, notes: 2 },
    });
    expect(await describeWorld(api)).toEqual(before);
    expect((await api.get(BACKUP)).body).toEqual({
      ...backup,
      exportedAt: expect.any(String),
    });
  });

  it("moves everything to a different install", async () => {
    await seedWorld(api);
    const backup = (await api.get(BACKUP)).body;
    const other = await startServer();

    const response = await other.post(RESTORE, backup);

    expect(response.status).toBe(200);
    expect(await describeWorld(other)).toEqual(await describeWorld(api));
  });

  it("can be repeated without duplicating snapshots", async () => {
    await seedWorld(api);
    const backup = (await api.get(BACKUP)).body;
    const before = await describeWorld(api);

    const onTop = await api.post(RESTORE, backup);
    const again = await api.post(RESTORE, backup);

    for (const response of [onTop, again]) {
      expect(response.body).toEqual({
        ok: true,
        restored: { characters: 2, snapshots: 0, notes: 2 },
      });
    }
    expect(await describeWorld(api)).toEqual(before);
  });

  it("tells snapshots apart by character, time and label", async () => {
    const snapshot = {
      characterId: "sariel",
      label: "Act one",
      itemCount: 0,
      createdAt: 1_700_000_000_000,
      moodboard: { items: [] },
    };
    const backup = emptyBackup({
      moodboardSnapshots: [
        snapshot,
        { ...snapshot }, // an exact repeat within the same file
        { ...snapshot, label: null },
        { ...snapshot, label: "Act two" },
        { ...snapshot, createdAt: 1_700_000_000_001 },
        { ...snapshot, characterId: "thorn" },
      ],
    });

    const first = await api.post(RESTORE, backup);
    const second = await api.post(RESTORE, backup);

    expect(first.body.restored.snapshots).toBe(5);
    expect(second.body.restored.snapshots).toBe(0);
    expect(await snapshotsOf(api, "sariel")).toHaveLength(4);
    expect(await snapshotsOf(api, "thorn")).toHaveLength(1);
  });

  it("replaces listed characters and leaves the others alone", async () => {
    await api.put("/api/state/sariel", { hp: 1, stale: true });
    await api.put("/api/state/bystander", { hp: 99 });
    const before = (await api.get("/api/characters")).body.characters;
    const bystanderUpdatedAt = before.find(
      (character) => character.id === "bystander",
    ).updatedAt;

    const response = await api.post(
      RESTORE,
      emptyBackup({
        characters: [
          { id: "sariel", updatedAt: 1_700_000_000_000, state: { hp: 31 } },
          { id: "newcomer", state: { sheet: { name: "Wren" } } },
        ],
      }),
    );

    expect(response.body.restored).toEqual({
      characters: 2,
      snapshots: 0,
      notes: 0,
    });
    // Replaced outright, not merged.
    expect((await api.get("/api/state/sariel")).body).toEqual({ hp: 31 });
    expect((await api.get("/api/state/bystander")).body).toEqual({ hp: 99 });

    const after = (await api.get("/api/characters")).body.characters;
    const byId = Object.fromEntries(after.map((entry) => [entry.id, entry]));
    expect(byId.sariel.updatedAt).toBe(1_700_000_000_000);
    expect(byId.bystander.updatedAt).toBe(bystanderUpdatedAt);
    // No timestamp in the backup: stamped with the time of the restore.
    expect(byId.newcomer.updatedAt).toBeGreaterThanOrEqual(bystanderUpdatedAt);
    expect(byId.newcomer.name).toBe("Wren");
  });

  it("overwrites a note with the same id and keeps the rest", async () => {
    const kept = (await api.post(NOTES, { title: "Kept", body: "kept\n" }))
      .body;
    const replaced = (await api.post(NOTES, { title: "Old", body: "old\n" }))
      .body;
    const markdown =
      "---\ntitle: New\ntags:\n  - restored\ncreated: '2026-01-01T00:00:00.000Z'\nupdated: '2026-01-02T00:00:00.000Z'\n---\nnew\n";

    const response = await api.post(
      RESTORE,
      emptyBackup({
        notes: [
          { id: replaced.id, markdown },
          { id: "brand-new", markdown: "No front matter at all.\n" },
        ],
      }),
    );

    expect(response.body.restored.notes).toBe(2);
    expect((await api.get(`${NOTES}/${replaced.id}`)).body).toEqual({
      id: replaced.id,
      title: "New",
      tags: ["restored"],
      created: "2026-01-01T00:00:00.000Z",
      updated: "2026-01-02T00:00:00.000Z",
      body: "new\n",
    });
    expect((await api.get(`${NOTES}/brand-new`)).body.body).toBe(
      "No front matter at all.\n",
    );
    expect((await api.get(`${NOTES}/${kept.id}`)).body).toEqual(kept);
    expect(
      await fs.readFile(
        path.join(api.paths.notesDir, `${replaced.id}.md`),
        "utf8",
      ),
    ).toBe(markdown);
  });

  it("treats a missing section as empty", async () => {
    const response = await api.post(RESTORE, {
      format: "digital-dnd-table-backup",
      version: 1,
    });

    expect(response.status).toBe(200);
    expect(response.body.restored).toEqual({
      characters: 0,
      snapshots: 0,
      notes: 0,
    });
  });

  const validCharacter = { id: "sariel", state: { hp: 31 } };
  const validSnapshot = {
    characterId: "sariel",
    label: null,
    createdAt: 1_700_000_000_000,
    moodboard: { items: [] },
  };
  const validNote = { id: "fine", markdown: "fine\n" };

  it.each([
    ["an unknown format", emptyBackup({ format: "some-other-app" })],
    ["a missing format", { version: 1, characters: [] }],
    ["a newer version", emptyBackup({ version: 2 })],
    ["a version given as text", emptyBackup({ version: "1" })],
    ["an array", [emptyBackup()]],
    ["characters that are not a list", emptyBackup({ characters: {} })],
    ["snapshots that are not a list", emptyBackup({ moodboardSnapshots: 3 })],
    ["notes that are not a list", emptyBackup({ notes: "none" })],
    ["a character that is not an object", emptyBackup({ characters: ["x"] })],
    [
      "a character with an invalid id",
      emptyBackup({ characters: [{ ...validCharacter, id: "../etc" }] }),
    ],
    [
      "a character without a state",
      emptyBackup({ characters: [{ id: "sariel" }] }),
    ],
    [
      "a character whose state is a list",
      emptyBackup({ characters: [{ id: "sariel", state: [1] }] }),
    ],
    [
      "a character with a bad timestamp",
      emptyBackup({ characters: [{ ...validCharacter, updatedAt: "now" }] }),
    ],
    [
      "the same character twice",
      emptyBackup({ characters: [validCharacter, validCharacter] }),
    ],
    [
      "a snapshot with an invalid character id",
      emptyBackup({
        moodboardSnapshots: [{ ...validSnapshot, characterId: "a b" }],
      }),
    ],
    [
      "a snapshot without a timestamp",
      emptyBackup({
        moodboardSnapshots: [{ ...validSnapshot, createdAt: undefined }],
      }),
    ],
    [
      "a snapshot with a numeric label",
      emptyBackup({ moodboardSnapshots: [{ ...validSnapshot, label: 7 }] }),
    ],
    [
      "a snapshot without a moodboard",
      emptyBackup({
        moodboardSnapshots: [{ ...validSnapshot, moodboard: null }],
      }),
    ],
    [
      "a snapshot with a negative item count",
      emptyBackup({
        moodboardSnapshots: [{ ...validSnapshot, itemCount: -1 }],
      }),
    ],
    [
      "a note whose id climbs out of the notes directory",
      emptyBackup({ notes: [{ ...validNote, id: "../../evil" }] }),
    ],
    [
      "a note whose id is a Windows path",
      emptyBackup({ notes: [{ ...validNote, id: "C:\\evil" }] }),
    ],
    [
      "a note whose id has a file extension",
      emptyBackup({ notes: [{ ...validNote, id: "evil.md" }] }),
    ],
    [
      "a note whose id is not a string",
      emptyBackup({ notes: [{ ...validNote, id: 5 }] }),
    ],
    ["a note without markdown", emptyBackup({ notes: [{ id: "fine" }] })],
    ["the same note twice", emptyBackup({ notes: [validNote, validNote] })],
  ])("rejects %s with 400", async (_label, payload) => {
    const response = await api.post(RESTORE, payload);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: expect.any(String) });
  });

  it("rejects a request without a JSON body", async () => {
    const missing = await api.request("POST", RESTORE);
    const malformed = await api.request("POST", RESTORE, {
      body: '{"format": "digital-dnd-table-backup", ',
      headers: { "Content-Type": "application/json" },
    });

    expect(missing.status).toBe(400);
    expect(malformed.status).toBe(400);
  });

  it("writes nothing at all when any part of the backup is invalid", async () => {
    await api.put("/api/state/sariel", { hp: 1 });

    const response = await api.post(
      RESTORE,
      emptyBackup({
        characters: [{ id: "sariel", state: { hp: 31 } }, validCharacter],
        moodboardSnapshots: [validSnapshot],
        notes: [validNote, { id: "../../evil", markdown: "x" }],
      }),
    );

    expect(response.status).toBe(400);
    expect((await api.get("/api/state/sariel")).body).toEqual({ hp: 1 });
    expect(await snapshotsOf(api, "sariel")).toEqual([]);
    expect((await api.get(NOTES)).body).toEqual({ notes: [] });
    expect(await fs.readdir(api.rootDir)).not.toContain("evil.md");
  });

  it("says which entry is wrong", async () => {
    const response = await api.post(
      RESTORE,
      emptyBackup({ notes: [validNote, { id: "Bad Id", markdown: "x" }] }),
    );

    expect(response.body.message).toContain("notes[1].id");
  });
});
