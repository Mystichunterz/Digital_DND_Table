import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import matter from "gray-matter";
import { badRequest } from "./errors.mjs";
import { isPathInside, writeFileAtomic } from "./utils.mjs";

const MAX_TITLE_LEN = 200;
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_TAGS = 20;
const NOTE_ID_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;
const TAG_RE = /^[a-zA-Z0-9 _-]{1,40}$/;
const NOTE_EXTENSION = ".md";

const refuseJavaScriptFrontMatter = () => {
  throw new Error("JavaScript front matter is not supported.");
};

// Always passed to gray-matter, for two reasons: by default it eval()s
// `---js` front matter, and when called without options it caches every
// document it has ever parsed. Notes are data, and they change on each save.
const MATTER_OPTIONS = {
  engines: {
    javascript: {
      parse: refuseJavaScriptFrontMatter,
      stringify: refuseJavaScriptFrontMatter,
    },
  },
};

export const isValidNoteId = (value) =>
  typeof value === "string" && NOTE_ID_RE.test(value);

const slugifyTitle = (title) =>
  String(title ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "note";

const generateNoteId = (title) =>
  `${slugifyTitle(title)}-${crypto.randomBytes(2).toString("hex")}`;

const validateTags = (rawTags) => {
  if (rawTags === undefined) return [];
  if (!Array.isArray(rawTags)) {
    throw badRequest("tags must be an array of strings.");
  }
  if (rawTags.length > MAX_TAGS) {
    throw badRequest(`tags array exceeds limit of ${MAX_TAGS}.`);
  }
  return rawTags.map((tag) => {
    const trimmed = String(tag ?? "").trim();
    if (!TAG_RE.test(trimmed)) {
      throw badRequest(`Invalid tag: ${trimmed}`);
    }
    return trimmed;
  });
};

// Unquoted YAML timestamps parse to Date objects; keep them ISO strings.
const toTimestamp = (value) => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  return String(value ?? new Date().toISOString());
};

// A note's id is its file name; an `id` in the front matter is informational
// and never decides which file gets read or written.
const parseNote = (id, raw) => {
  const parsed = matter(raw, MATTER_OPTIONS);
  const data = parsed.data ?? {};
  return {
    id,
    title: String(data.title ?? "Untitled"),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    created: toTimestamp(data.created),
    updated: toTimestamp(data.updated),
    body: parsed.content ?? "",
  };
};

const serializeNote = (note) => {
  const front = {
    id: note.id,
    title: note.title,
    tags: note.tags,
    created: note.created,
    updated: note.updated,
  };
  // The body goes in as a file object: handed a bare string, gray-matter
  // parses the body itself for front matter, so a note starting with `---`
  // would have its opening lines moved into the metadata.
  return matter.stringify({ content: note.body ?? "" }, front, MATTER_OPTIONS);
};

export const createJournalStore = ({ notesDir, logger = console }) => {
  const notesRoot = path.resolve(notesDir);

  const ensureNotesDirectoryExists = () => {
    fsSync.mkdirSync(notesRoot, { recursive: true });
  };

  // Throws a 400 unless `id` is a well-formed note id that stays inside the
  // notes directory.
  const noteFilePath = (id) => {
    if (!isValidNoteId(id)) {
      throw badRequest("Invalid note id.");
    }
    const filePath = path.join(notesRoot, `${id}${NOTE_EXTENSION}`);
    if (!isPathInside(notesRoot, filePath)) {
      throw badRequest("Invalid note path.");
    }
    return filePath;
  };

  // File-name stems of every .md file in the notes directory, valid note
  // ids or not. A missing directory is an empty journal.
  const listNoteFileStems = async () => {
    let entries;
    try {
      entries = await fs.readdir(notesRoot, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
    return entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(NOTE_EXTENSION))
      .map((entry) => entry.name.slice(0, -NOTE_EXTENSION.length));
  };

  const readNoteFile = async (id) =>
    parseNote(id, await fs.readFile(noteFilePath(id), "utf8"));

  const writeNoteFile = async (note) => {
    const filePath = noteFilePath(note.id);
    await fs.mkdir(notesRoot, { recursive: true });
    await writeFileAtomic(filePath, serializeNote(note));
  };

  const listNotes = async ({ includeBody = false } = {}) => {
    const summaries = [];
    for (const stem of await listNoteFileStems()) {
      try {
        const raw = await fs.readFile(
          path.join(notesRoot, `${stem}${NOTE_EXTENSION}`),
          "utf8",
        );
        const { body, ...summary } = parseNote(stem, raw);
        summaries.push(includeBody ? { ...summary, body } : summary);
      } catch (error) {
        logger.warn(
          `[journal] Skipped malformed note file ${stem}${NOTE_EXTENSION}:`,
          error.message,
        );
      }
    }
    summaries.sort((a, b) => b.updated.localeCompare(a.updated));
    return summaries;
  };

  // Raw file access for backup / restore: whole .md files, front matter
  // included. Files whose names are not valid note ids cannot be addressed
  // through the API (or restored), so they are reported rather than exported.
  const listRawNoteIds = async () => {
    const ids = [];
    const skipped = [];
    for (const stem of await listNoteFileStems()) {
      (isValidNoteId(stem) ? ids : skipped).push(stem);
    }
    ids.sort();
    return { ids, skipped };
  };

  // Resolves to null when the note does not exist.
  const readRawNote = async (id) => {
    try {
      return await fs.readFile(noteFilePath(id), "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
  };

  const writeRawNote = async (id, markdown) => {
    const filePath = noteFilePath(id);
    await fs.mkdir(notesRoot, { recursive: true });
    await writeFileAtomic(filePath, markdown);
  };

  const noteExists = async (id) => {
    try {
      await fs.access(noteFilePath(id));
      return true;
    } catch {
      return false;
    }
  };

  const deleteNoteFile = async (id) => {
    await fs.unlink(noteFilePath(id));
  };

  return {
    ensureNotesDirectoryExists,
    listNotes,
    readNoteFile,
    writeNoteFile,
    noteExists,
    deleteNoteFile,
    listRawNoteIds,
    readRawNote,
    writeRawNote,
  };
};

export const registerJournalRoutes = (
  app,
  { listNotes, readNoteFile, writeNoteFile, noteExists, deleteNoteFile },
) => {
  app.get("/api/journal/notes", async (request, response, next) => {
    try {
      const includeBody = String(request.query.include ?? "")
        .split(",")
        .map((part) => part.trim())
        .includes("body");
      response.json({ notes: await listNotes({ includeBody }) });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/journal/notes/:id", async (request, response, next) => {
    try {
      const id = request.params.id;
      if (!isValidNoteId(id)) {
        response.status(400).json({ message: "Invalid note id." });
        return;
      }
      try {
        const note = await readNoteFile(id);
        response.json(note);
      } catch (error) {
        if (error.code === "ENOENT") {
          response.status(404).json({ message: "Note not found." });
          return;
        }
        throw error;
      }
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/journal/notes", async (request, response, next) => {
    try {
      const rawTitle = String(request.body?.title ?? "").trim();
      if (!rawTitle) {
        response.status(400).json({ message: "title is required." });
        return;
      }
      if (rawTitle.length > MAX_TITLE_LEN) {
        response.status(400).json({ message: "title too long." });
        return;
      }
      const body = String(request.body?.body ?? "");
      if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) {
        response.status(400).json({ message: "body too large." });
        return;
      }
      const tags = validateTags(request.body?.tags);

      let id = generateNoteId(rawTitle);
      while (await noteExists(id)) {
        id = generateNoteId(rawTitle);
      }
      const now = new Date().toISOString();
      const note = {
        id,
        title: rawTitle,
        tags,
        created: now,
        updated: now,
        body,
      };
      await writeNoteFile(note);
      response.status(201).json(note);
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/journal/notes/:id", async (request, response, next) => {
    try {
      const id = request.params.id;
      if (!isValidNoteId(id)) {
        response.status(400).json({ message: "Invalid note id." });
        return;
      }
      let existing;
      try {
        existing = await readNoteFile(id);
      } catch (error) {
        if (error.code === "ENOENT") {
          response.status(404).json({ message: "Note not found." });
          return;
        }
        throw error;
      }
      const updates = request.body ?? {};
      if (updates.title !== undefined) {
        const t = String(updates.title).trim();
        if (!t) {
          response.status(400).json({ message: "title cannot be empty." });
          return;
        }
        if (t.length > MAX_TITLE_LEN) {
          response.status(400).json({ message: "title too long." });
          return;
        }
        existing.title = t;
      }
      if (updates.tags !== undefined) {
        existing.tags = validateTags(updates.tags);
      }
      if (updates.body !== undefined) {
        const b = String(updates.body);
        if (Buffer.byteLength(b, "utf8") > MAX_BODY_BYTES) {
          response.status(400).json({ message: "body too large." });
          return;
        }
        existing.body = b;
      }
      existing.updated = new Date().toISOString();
      await writeNoteFile(existing);
      response.json(existing);
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/journal/notes/:id", async (request, response, next) => {
    try {
      const id = request.params.id;
      if (!isValidNoteId(id)) {
        response.status(400).json({ message: "Invalid note id." });
        return;
      }
      try {
        await deleteNoteFile(id);
      } catch (error) {
        if (error.code === "ENOENT") {
          response.status(404).json({ message: "Note not found." });
          return;
        }
        throw error;
      }
      response.json({ deleted: id });
    } catch (error) {
      next(error);
    }
  });
};
