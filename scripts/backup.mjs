// Write a full backup — every character's state, every moodboard snapshot
// and every journal note — to backups/backup-<timestamp>.json. It is the
// same document GET /api/backup serves and POST /api/backup/restore reads.
// Reads the database and the notes directly (DATA_DIR / NOTES_DIR, default
// ./data and ./notes), so the API server does not have to be running.
// usage: npm run backup
import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import {
  backupChunks,
  backupStream,
  createBackupSummary,
} from "../server/backup.mjs";
import { loadEnvFile, resolvePaths } from "../server/config.mjs";
import { createJournalStore } from "../server/journal.mjs";
import { createStateStore, stateDbPath } from "../server/state.mjs";

loadEnvFile();

const { dataDir, notesDir } = resolvePaths();
const BACKUP_DIR = path.join(process.cwd(), "backups");

const hasDatabase = fsSync.existsSync(stateDbPath(dataDir));

if (!hasDatabase && !fsSync.existsSync(notesDir)) {
  console.error(
    `No database in ${dataDir} and no notes in ${notesDir} — nothing to back up.`,
  );
  process.exit(1);
}

if (!hasDatabase) {
  console.warn(`No database in ${dataDir} — backing up notes only.`);
}

// Opening the store creates the database if it is missing, which a backup
// has no business doing.
const stateStore = hasDatabase ? createStateStore({ dataDir }) : null;
const journal = createJournalStore({ notesDir });
const exportedAt = new Date();
const summary = createBackupSummary();

const timestamp = exportedAt.toISOString().replace(/[:.]/g, "-");
const backupPath = path.join(BACKUP_DIR, `backup-${timestamp}.json`);
// Written under another name first, so an interrupted run never leaves
// behind something that looks like a finished backup.
const partialPath = `${backupPath}.partial`;

try {
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  await pipeline(
    backupStream(backupChunks({ stateStore, journal, exportedAt, summary })),
    fsSync.createWriteStream(partialPath, { flags: "wx" }),
  );
  await fs.rename(partialPath, backupPath);

  const { size } = await fs.stat(backupPath);
  const sizeMb = (size / (1024 * 1024)).toFixed(2);

  for (const what of summary.skipped) {
    console.warn(`Left out ${what}.`);
  }

  console.log(
    `Backup written: ${backupPath} (${sizeMb} MB) — characters=${summary.characters}, snapshots=${summary.snapshots}, notes=${summary.notes}`,
  );
} catch (error) {
  await fs.rm(partialPath, { force: true });
  console.error(`Backup failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  stateStore?.close();
}
