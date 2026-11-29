// @vitest-environment node
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nextMillisecond, startTestServer } from "./test-utils.mjs";

const NOTES = "/api/journal/notes";
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

let api;

beforeEach(async () => {
  api = await startTestServer();
});

afterEach(async () => {
  delete globalThis.__journalTestEvaluated;
  await api.stop();
});

const createNote = async (fields) => {
  const response = await api.post(NOTES, fields);
  expect(response.status).toBe(201);
  return response.body;
};

const noteFile = (id) => path.join(api.paths.notesDir, `${id}.md`);

const writeNoteFile = (id, content) =>
  fs.writeFile(noteFile(id), content, "utf8");

// Ids that are not note ids, as they would appear in a URL. The first few
// are what a path-traversal attempt looks like once Express decodes it.
const INVALID_NOTE_IDS = [
  "..%2Fsecret",
  "..%2F..%2Fsecret",
  "..%5Csecret",
  "%2e%2e%2fsecret",
  "notes%2Fnested",
  "C%3A%5Csecret",
  "secret.md",
  "Has%20Space",
  "UPPERCASE",
  "-leading-dash",
  "a".repeat(82),
];

describe("POST /api/journal/notes", () => {
  it("creates a note and stores it as a markdown file", async () => {
    const response = await api.post(NOTES, {
      title: "  Session One: The Heist!  ",
      body: "We met in a tavern.\n",
      tags: ["session", " recap "],
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.stringMatching(/^session-one-the-heist-[0-9a-f]{4}$/),
      title: "Session One: The Heist!",
      tags: ["session", "recap"],
      created: expect.stringMatching(ISO_TIMESTAMP),
      updated: expect.stringMatching(ISO_TIMESTAMP),
      body: "We met in a tavern.\n",
    });
    expect(response.body.updated).toBe(response.body.created);

    const stored = await fs.readFile(noteFile(response.body.id), "utf8");
    expect(stored).toMatch(/^---\n/);
    expect(stored).toContain(`id: ${response.body.id}\n`);
    expect(stored).toContain("We met in a tavern.\n");
  });

  it("defaults the body and the tags", async () => {
    const note = await createNote({ title: "Bare" });

    expect(note.body).toBe("");
    expect(note.tags).toEqual([]);
  });

  it("gives notes with the same title different ids", async () => {
    const first = await createNote({ title: "Twin" });
    const second = await createNote({ title: "Twin" });

    expect(second.id).not.toBe(first.id);
    expect((await api.get(NOTES)).body.notes).toHaveLength(2);
  });

  it("falls back to a generic id when the title has no usable characters", async () => {
    const note = await createNote({ title: "¡¿?!" });

    expect(note.id).toMatch(/^note-[0-9a-f]{4}$/);
  });

  it.each([
    ["a missing title", {}, "title is required."],
    ["a blank title", { title: "   " }, "title is required."],
    ["an overlong title", { title: "t".repeat(201) }, "title too long."],
    [
      "tags that are not an array",
      { title: "ok", tags: "session" },
      "tags must be an array of strings.",
    ],
    [
      "too many tags",
      { title: "ok", tags: Array.from({ length: 21 }, (_, i) => `t${i}`) },
      "tags array exceeds limit of 20.",
    ],
    [
      "a tag with illegal characters",
      { title: "ok", tags: ["fine", "not/fine"] },
      "Invalid tag: not/fine",
    ],
    ["an empty tag", { title: "ok", tags: [""] }, "Invalid tag: "],
    [
      "a body over 1 MiB",
      { title: "ok", body: "b".repeat(1024 * 1024 + 1) },
      "body too large.",
    ],
  ])("rejects %s with 400", async (_label, fields, message) => {
    const response = await api.post(NOTES, fields);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message });
    expect(await fs.readdir(api.paths.notesDir)).toEqual([]);
  });

  it("accepts a title and a body right at their limits", async () => {
    const note = await createNote({
      title: "t".repeat(200),
      body: "b".repeat(1024 * 1024),
    });

    expect(note.title).toHaveLength(200);
  });

  it("rejects a request without a body", async () => {
    const response = await api.request("POST", NOTES);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "title is required." });
  });
});

describe("GET /api/journal/notes", () => {
  it("is an empty list for an empty journal", async () => {
    const response = await api.get(NOTES);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ notes: [] });
  });

  it("lists summaries without bodies by default", async () => {
    const note = await createNote({
      title: "Lore",
      body: "Long ago...\n",
      tags: ["lore"],
    });

    const response = await api.get(NOTES);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      notes: [
        {
          id: note.id,
          title: "Lore",
          tags: ["lore"],
          created: note.created,
          updated: note.updated,
        },
      ],
    });
  });

  it("includes bodies with ?include=body", async () => {
    const note = await createNote({ title: "Lore", body: "Long ago...\n" });

    const plain = await api.get(`${NOTES}?include=body`);
    const amongOthers = await api.get(`${NOTES}?include=tags,%20body`);

    expect(plain.body.notes).toEqual([{ ...note }]);
    expect(amongOthers.body.notes[0].body).toBe("Long ago...\n");
  });

  it("lists the most recently updated note first", async () => {
    const older = await createNote({ title: "Older" });
    await nextMillisecond();
    const newer = await createNote({ title: "Newer" });

    const ids = async () =>
      (await api.get(NOTES)).body.notes.map((note) => note.id);

    expect(await ids()).toEqual([newer.id, older.id]);

    await nextMillisecond();
    await api.put(`${NOTES}/${older.id}`, { body: "touched\n" });

    expect(await ids()).toEqual([older.id, newer.id]);
  });

  it("skips a file it cannot parse and still lists the rest", async () => {
    const note = await createNote({ title: "Fine" });
    await writeNoteFile("broken", "---\ntitle: [unclosed\n---\nbody\n");

    const response = await api.get(NOTES);

    expect(response.status).toBe(200);
    expect(response.body.notes.map((entry) => entry.id)).toEqual([note.id]);
    expect(api.logger.calls.warn).toHaveLength(1);
    expect(api.logger.calls.warn[0][0]).toContain("broken.md");
  });

  it("ignores files that are not markdown", async () => {
    await fs.writeFile(path.join(api.paths.notesDir, "todo.txt"), "x");
    await fs.mkdir(path.join(api.paths.notesDir, "folder.md"));

    expect((await api.get(NOTES)).body).toEqual({ notes: [] });
  });

  it("reads hand-written files, filling in what the front matter lacks", async () => {
    await writeNoteFile("handmade", "Just some text.\n");
    await writeNoteFile(
      "dated",
      "---\ntitle: Dated\ntags: [a, 2]\ncreated: 2026-04-28T10:00:00Z\nupdated: 2026-04-29T11:30:00Z\n---\nBody.\n",
    );

    const { notes } = (await api.get(`${NOTES}?include=body`)).body;
    const byId = Object.fromEntries(notes.map((note) => [note.id, note]));

    expect(byId.handmade).toMatchObject({
      title: "Untitled",
      tags: [],
      body: "Just some text.\n",
    });
    // Unquoted YAML timestamps arrive as Date objects; the API keeps them
    // in the same ISO form it writes.
    expect(byId.dated).toEqual({
      id: "dated",
      title: "Dated",
      tags: ["a", "2"],
      created: "2026-04-28T10:00:00.000Z",
      updated: "2026-04-29T11:30:00.000Z",
      body: "Body.\n",
    });
  });
});

describe("GET /api/journal/notes/:id", () => {
  it("returns the whole note", async () => {
    const note = await createNote({
      title: "Lore",
      body: "Long ago...\n",
      tags: ["lore"],
    });

    const response = await api.get(`${NOTES}/${note.id}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(note);
  });

  it("responds 404 for a note that does not exist", async () => {
    const response = await api.get(`${NOTES}/no-such-note`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: "Note not found." });
  });

  it.each(INVALID_NOTE_IDS)("rejects the id %s with 400", async (id) => {
    const response = await api.get(`${NOTES}/${id}`);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid note id." });
  });
});

describe("PUT /api/journal/notes/:id", () => {
  it("updates only the fields that were sent", async () => {
    const note = await createNote({
      title: "Draft",
      body: "First words.\n",
      tags: ["wip"],
    });
    await nextMillisecond();

    const retitled = await api.put(`${NOTES}/${note.id}`, {
      title: "  Final  ",
    });

    expect(retitled.status).toBe(200);
    expect(retitled.body).toEqual({
      ...note,
      title: "Final",
      updated: expect.stringMatching(ISO_TIMESTAMP),
    });
    expect(retitled.body.updated > note.updated).toBe(true);
    expect(retitled.body.created).toBe(note.created);

    await api.put(`${NOTES}/${note.id}`, { body: "Second words.\n" });
    const retagged = await api.put(`${NOTES}/${note.id}`, { tags: [] });

    expect(retagged.body).toMatchObject({
      id: note.id,
      title: "Final",
      body: "Second words.\n",
      tags: [],
      created: note.created,
    });
    expect((await api.get(`${NOTES}/${note.id}`)).body).toEqual(retagged.body);
  });

  it("bumps `updated` even when nothing else changes", async () => {
    const note = await createNote({ title: "Still" });
    await nextMillisecond();

    const response = await api.put(`${NOTES}/${note.id}`, {});

    expect(response.status).toBe(200);
    expect(response.body.updated > note.updated).toBe(true);
    expect(response.body.title).toBe("Still");
  });

  it.each([
    ["an empty title", { title: "  " }, "title cannot be empty."],
    ["an overlong title", { title: "t".repeat(201) }, "title too long."],
    [
      "tags that are not an array",
      { tags: { a: 1 } },
      "tags must be an array of strings.",
    ],
    ["an illegal tag", { tags: ["<b>"] }, "Invalid tag: <b>"],
    [
      "a body over 1 MiB",
      { body: "b".repeat(1024 * 1024 + 1) },
      "body too large.",
    ],
  ])(
    "rejects %s with 400 and leaves the note as it was",
    async (_label, updates, message) => {
      const note = await createNote({ title: "Keep", body: "Intact.\n" });

      const response = await api.put(`${NOTES}/${note.id}`, updates);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message });
      expect((await api.get(`${NOTES}/${note.id}`)).body).toEqual(note);
    },
  );

  it("responds 404 for a note that does not exist", async () => {
    const response = await api.put(`${NOTES}/no-such-note`, { title: "x" });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: "Note not found." });
    expect(await fs.readdir(api.paths.notesDir)).toEqual([]);
  });

  it.each(INVALID_NOTE_IDS)("rejects the id %s with 400", async (id) => {
    const response = await api.put(`${NOTES}/${id}`, { title: "x" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid note id." });
  });
});

describe("DELETE /api/journal/notes/:id", () => {
  it("deletes the note and its file", async () => {
    const doomed = await createNote({ title: "Doomed" });
    const kept = await createNote({ title: "Kept" });

    const response = await api.delete(`${NOTES}/${doomed.id}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ deleted: doomed.id });
    expect((await api.get(`${NOTES}/${doomed.id}`)).status).toBe(404);
    expect(await fs.readdir(api.paths.notesDir)).toEqual([`${kept.id}.md`]);
  });

  it("responds 404 for an unknown or already deleted note", async () => {
    const note = await createNote({ title: "Once" });
    await api.delete(`${NOTES}/${note.id}`);

    const again = await api.delete(`${NOTES}/${note.id}`);

    expect(again.status).toBe(404);
    expect(again.body).toEqual({ message: "Note not found." });
    expect((await api.delete(`${NOTES}/no-such-note`)).status).toBe(404);
  });

  it.each(INVALID_NOTE_IDS)("rejects the id %s with 400", async (id) => {
    const response = await api.delete(`${NOTES}/${id}`);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid note id." });
  });
});

describe("ids and the file system", () => {
  it("never reaches a file outside the notes directory", async () => {
    // A markdown file one level above notes/, exactly where `../secret`
    // would point.
    const outside = path.join(api.rootDir, "secret.md");
    await fs.writeFile(outside, "---\ntitle: Secret\n---\nhidden\n", "utf8");

    for (const id of ["..%2Fsecret", "..%5Csecret", "%2e%2e%2fsecret"]) {
      expect((await api.get(`${NOTES}/${id}`)).status).toBe(400);
      expect((await api.put(`${NOTES}/${id}`, { body: "x" })).status).toBe(400);
      expect((await api.delete(`${NOTES}/${id}`)).status).toBe(400);
    }

    expect(await fs.readFile(outside, "utf8")).toBe(
      "---\ntitle: Secret\n---\nhidden\n",
    );
  });

  it("does not rewrite an id into a different, valid one", async () => {
    // "My.Note" used to be sanitised to "mynote" and act on that note.
    const victim = "mynote";
    await writeNoteFile(victim, "---\ntitle: Victim\n---\nstill here\n");

    const response = await api.delete(`${NOTES}/My.Note`);

    expect(response.status).toBe(400);
    expect((await api.get(`${NOTES}/${victim}`)).status).toBe(200);
  });

  it("identifies a note by its file name, whatever its front matter says", async () => {
    await writeNoteFile("alpha", "---\nid: beta\ntitle: Alpha\n---\nA\n");
    await writeNoteFile("beta", "---\nid: beta\ntitle: Beta\n---\nB\n");

    const listed = (await api.get(NOTES)).body.notes;
    expect(listed.map((note) => note.id).sort()).toEqual(["alpha", "beta"]);

    const updated = await api.put(`${NOTES}/alpha`, { body: "A2\n" });

    expect(updated.status).toBe(200);
    expect(updated.body.id).toBe("alpha");
    expect((await api.get(`${NOTES}/alpha`)).body).toMatchObject({
      title: "Alpha",
      body: "A2\n",
    });
    // The update used to land in beta.md, on top of the other note.
    expect((await api.get(`${NOTES}/beta`)).body).toMatchObject({
      title: "Beta",
      body: "B\n",
    });
  });
});

describe("note bodies that look like front matter", () => {
  it.each([
    ["a horizontal rule", "---\nAfter the rule.\n"],
    ["a front matter block", "---\ntitle: Hijacked\nid: other\n---\nRest.\n"],
    ["only a rule", "---\n"],
  ])("keeps a body starting with %s intact", async (_label, body) => {
    const note = await createNote({ title: "Mine", body, tags: ["safe"] });

    const stored = (await api.get(`${NOTES}/${note.id}`)).body;
    expect(stored).toEqual({ ...note, body });

    const edited = `${body}More.\n`;
    await api.put(`${NOTES}/${note.id}`, { body: edited });

    expect((await api.get(`${NOTES}/${note.id}`)).body).toMatchObject({
      id: note.id,
      title: "Mine",
      tags: ["safe"],
      body: edited,
    });
  });

  it("never evaluates JavaScript front matter in a body", async () => {
    const body =
      "---js\n{ title: (globalThis.__journalTestEvaluated = true) }\n---\nText.\n";

    const note = await createNote({ title: "Inert", body });
    await api.put(`${NOTES}/${note.id}`, { tags: ["x"] });

    expect(globalThis.__journalTestEvaluated).toBeUndefined();
    expect((await api.get(`${NOTES}/${note.id}`)).body.body).toBe(body);
  });

  it("never evaluates JavaScript front matter in a file", async () => {
    const kept = await createNote({ title: "Kept" });
    await writeNoteFile(
      "planted",
      "---js\n{ title: (globalThis.__journalTestEvaluated = true) }\n---\nText.\n",
    );

    const listed = await api.get(`${NOTES}?include=body`);
    const single = await api.get(`${NOTES}/planted`);

    expect(globalThis.__journalTestEvaluated).toBeUndefined();
    expect(listed.body.notes.map((note) => note.id)).toEqual([kept.id]);
    expect(single.status).toBe(500);
    expect(single.body).toEqual({ message: "Internal server error." });
  });
});
