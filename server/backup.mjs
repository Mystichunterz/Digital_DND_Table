// Whole-app backup and restore: every character's state, every moodboard
// snapshot and every journal note, as one JSON document. The same document
// is produced by GET /api/backup and by `npm run backup`.
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { badRequest } from "./errors.mjs";
import { isValidNoteId } from "./journal.mjs";
import { isValidCharacterId } from "./state.mjs";

export const BACKUP_FORMAT = "digital-dnd-table-backup";
export const BACKUP_VERSION = 1;

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const isNonNegativeInteger = (value) =>
  Number.isSafeInteger(value) && value >= 0;

const twoDigits = (value) => String(value).padStart(2, "0");

// Dated in local time: it names the day the person took the backup.
export const backupFileName = (date) =>
  `dnd-table-backup-${date.getFullYear()}-${twoDigits(
    date.getMonth() + 1,
  )}-${twoDigits(date.getDate())}.json`;

// What an export wrote, plus a description of anything it had to leave out.
export const createBackupSummary = () => ({
  characters: 0,
  snapshots: 0,
  notes: 0,
  skipped: [],
});

// The chunks of `{ ...fields, [documentKey]: <documentJson> }`, with the
// stored document spliced in as the JSON text it already is.
const entryChunks = (separator, fields, documentKey, documentJson) => [
  `${separator}${JSON.stringify(fields).slice(0, -1)},${JSON.stringify(
    documentKey,
  )}:`,
  documentJson,
  "}",
];

// Yields the backup document as JSON text, a piece at a time.
//
// A state document can be tens of megabytes and every snapshot is a full
// copy of a moodboard, so the backup is never assembled as one value (that
// would also run into V8's maximum string length): documents are read one
// row at a time and passed through without being parsed.
//
// Everything that can reasonably fail is looked up before the first chunk,
// so a consumer that pulls one chunk before committing to a response can
// still report the failure cleanly. `stateStore` may be null when there is
// no database yet. `summary` is filled in as entries are written.
export async function* backupChunks({
  stateStore,
  journal,
  exportedAt = new Date(),
  summary = createBackupSummary(),
}) {
  const stmts = stateStore?.stmts;
  const characterIds = stmts ? stmts.listCharacterIds.all() : [];
  const snapshotIds = stmts ? stmts.listMoodboardSnapshotIds.all() : [];
  const notes = await journal.listRawNoteIds();

  const header = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: exportedAt.toISOString(),
  };
  yield `${JSON.stringify(header).slice(0, -1)},"characters":[`;

  let separator = "";

  for (const { character_id: id } of characterIds) {
    const row = stmts.exportCharacterState.get(id);

    // Deleted since the ids were listed.
    if (!row) continue;

    if (row.json_kind !== "object") {
      summary.skipped.push(
        `the state of character "${id}" (not a JSON object)`,
      );
      continue;
    }

    yield* entryChunks(
      separator,
      { id, updatedAt: row.updated_at },
      "state",
      row.state_json,
    );
    separator = ",";
    summary.characters += 1;
  }

  yield `],"moodboardSnapshots":[`;
  separator = "";

  for (const { id: snapshotId } of snapshotIds) {
    const row = stmts.exportMoodboardSnapshot.get(snapshotId);

    if (!row) continue;

    if (row.json_kind !== "object" && row.json_kind !== "array") {
      summary.skipped.push(
        `moodboard snapshot ${snapshotId} of character "${row.character_id}" (not a JSON object)`,
      );
      continue;
    }

    yield* entryChunks(
      separator,
      {
        characterId: row.character_id,
        label: row.label,
        itemCount: row.item_count,
        createdAt: row.created_at,
      },
      "moodboard",
      row.moodboard_json,
    );
    separator = ",";
    summary.snapshots += 1;
  }

  yield `],"notes":[`;
  separator = "";

  for (const stem of notes.skipped) {
    summary.skipped.push(
      `the note file "${stem}.md" (its name is not a valid note id)`,
    );
  }

  for (const id of notes.ids) {
    const markdown = await journal.readRawNote(id);

    if (markdown === null) continue;

    yield `${separator}${JSON.stringify({ id, markdown })}`;
    separator = ",";
    summary.notes += 1;
  }

  yield "]}\n";
}

// The backup as a byte stream, for piping into a response or a file.
export const backupStream = (chunks) =>
  Readable.from(chunks, { objectMode: false });

const entriesOf = (payload, key) => {
  const entries = payload[key] ?? [];

  if (!Array.isArray(entries)) {
    throw badRequest(`Backup "${key}" must be an array.`);
  }

  return entries;
};

// Validates a parsed backup document and returns its entries in the form
// the restore applies. Throws a 400 naming the first problem.
export const parseBackup = (payload) => {
  if (!isPlainObject(payload)) {
    throw badRequest("Backup must be a JSON object.");
  }

  if (payload.format !== BACKUP_FORMAT) {
    throw badRequest(
      `Not a Digital DND Table backup: "format" must be "${BACKUP_FORMAT}".`,
    );
  }

  if (payload.version !== BACKUP_VERSION) {
    throw badRequest(
      `Unsupported backup version: this server reads version ${BACKUP_VERSION}.`,
    );
  }

  const characterIds = new Set();
  const characters = entriesOf(payload, "characters").map((entry, index) => {
    const where = `characters[${index}]`;

    if (!isPlainObject(entry)) {
      throw badRequest(`Backup ${where} must be an object.`);
    }
    if (!isValidCharacterId(entry.id)) {
      throw badRequest(`Backup ${where}.id is not a valid character id.`);
    }
    if (characterIds.has(entry.id)) {
      throw badRequest(`Backup ${where}.id repeats "${entry.id}".`);
    }
    if (!isPlainObject(entry.state)) {
      throw badRequest(`Backup ${where}.state must be a JSON object.`);
    }
    if (entry.updatedAt != null && !isNonNegativeInteger(entry.updatedAt)) {
      throw badRequest(
        `Backup ${where}.updatedAt must be a millisecond timestamp.`,
      );
    }

    characterIds.add(entry.id);

    return {
      id: entry.id,
      state: entry.state,
      updatedAt: entry.updatedAt ?? null,
    };
  });

  const snapshots = entriesOf(payload, "moodboardSnapshots").map(
    (entry, index) => {
      const where = `moodboardSnapshots[${index}]`;

      if (!isPlainObject(entry)) {
        throw badRequest(`Backup ${where} must be an object.`);
      }
      if (!isValidCharacterId(entry.characterId)) {
        throw badRequest(
          `Backup ${where}.characterId is not a valid character id.`,
        );
      }
      if (entry.label != null && typeof entry.label !== "string") {
        throw badRequest(`Backup ${where}.label must be a string or null.`);
      }
      if (!isNonNegativeInteger(entry.createdAt)) {
        throw badRequest(
          `Backup ${where}.createdAt must be a millisecond timestamp.`,
        );
      }
      // Arrays are allowed because the snapshot route stores whatever
      // object it finds under `moodboard`.
      if (!entry.moodboard || typeof entry.moodboard !== "object") {
        throw badRequest(`Backup ${where}.moodboard must be a JSON object.`);
      }
      if (entry.itemCount != null && !isNonNegativeInteger(entry.itemCount)) {
        throw badRequest(
          `Backup ${where}.itemCount must be a non-negative integer.`,
        );
      }

      const items = Array.isArray(entry.moodboard.items)
        ? entry.moodboard.items
        : [];

      return {
        characterId: entry.characterId,
        label: entry.label ?? null,
        createdAt: entry.createdAt,
        moodboard: entry.moodboard,
        itemCount: entry.itemCount ?? items.length,
      };
    },
  );

  const noteIds = new Set();
  const notes = entriesOf(payload, "notes").map((entry, index) => {
    const where = `notes[${index}]`;

    if (!isPlainObject(entry)) {
      throw badRequest(`Backup ${where} must be an object.`);
    }
    if (!isValidNoteId(entry.id)) {
      throw badRequest(`Backup ${where}.id is not a valid note id.`);
    }
    if (noteIds.has(entry.id)) {
      throw badRequest(`Backup ${where}.id repeats "${entry.id}".`);
    }
    if (typeof entry.markdown !== "string") {
      throw badRequest(`Backup ${where}.markdown must be a string.`);
    }

    noteIds.add(entry.id);

    return { id: entry.id, markdown: entry.markdown };
  });

  return { characters, snapshots, notes };
};

export const createBackupService = ({ stateStore, journal }) => {
  const { db, stmts } = stateStore;

  // options: { exportedAt, summary } — see backupChunks.
  const exportChunks = (options) =>
    backupChunks({ stateStore, journal, ...options });

  // Returns how many snapshots were inserted (duplicates are left alone).
  const restoreDatabase = db.transaction(({ characters, snapshots }, now) => {
    for (const character of characters) {
      stmts.upsertCharacterState.run(
        character.id,
        JSON.stringify(character.state),
        character.updatedAt ?? now,
      );
    }

    let inserted = 0;

    for (const snapshot of snapshots) {
      const duplicate = stmts.findMoodboardSnapshot.get(
        snapshot.characterId,
        snapshot.createdAt,
        snapshot.label,
      );

      if (duplicate) continue;

      stmts.insertMoodboardSnapshot.run(
        snapshot.characterId,
        snapshot.label,
        JSON.stringify(snapshot.moodboard),
        snapshot.itemCount,
        snapshot.createdAt,
      );
      inserted += 1;
    }

    return inserted;
  });

  // Applies a backup document: listed characters are replaced, snapshots
  // not already present are added, listed notes are (over)written. Nothing
  // is written unless the whole document is valid. Restoring the same
  // backup twice is harmless, so a restore that fails part-way (the notes
  // are files, outside the database transaction) can simply be run again.
  const restore = async (payload) => {
    const backup = parseBackup(payload);
    const insertedSnapshots = restoreDatabase(backup, Date.now());

    for (const note of backup.notes) {
      await journal.writeRawNote(note.id, note.markdown);
    }

    return {
      characters: backup.characters.length,
      snapshots: insertedSnapshots,
      notes: backup.notes.length,
    };
  };

  return { exportChunks, restore };
};

export const registerBackupRoutes = (
  app,
  { exportChunks, restore, logger = console },
) => {
  app.get("/api/backup", async (request, response, next) => {
    const exportedAt = new Date();
    const summary = createBackupSummary();
    const chunks = exportChunks({ exportedAt, summary });
    let firstChunk;

    try {
      // Pull the first chunk before committing to a 200, so a failure to
      // even start the export is still an ordinary JSON error response.
      firstChunk = await chunks.next();
    } catch (error) {
      next(error);
      return;
    }

    const body = (async function* () {
      yield firstChunk.value;
      yield* chunks;
    })();

    response.set({
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${backupFileName(exportedAt)}"`,
      "Cache-Control": "no-store",
    });

    try {
      await pipeline(backupStream(body), response);
    } catch (error) {
      // The download is already under way and pipeline() has torn the
      // connection down, which is what tells the client it failed. A client
      // that simply went away is not worth a log line.
      if (error.code !== "ERR_STREAM_PREMATURE_CLOSE") {
        logger.error("[api] GET /api/backup failed mid-download:", error);
      }
      return;
    }

    for (const what of summary.skipped) {
      logger.warn(`[backup] left out ${what}`);
    }
  });

  app.post("/api/backup/restore", async (request, response, next) => {
    try {
      const restored = await restore(request.body);

      response.json({ ok: true, restored });
    } catch (error) {
      next(error);
    }
  });
};
