// Snapshot a character's current moodboard into the SQLite store, the same
// way the "Save snapshot" button does.
// usage: npm run backup:moodboard -- [characterId] [label]
// Reads the same database as the API server (DATA_DIR, default ./data).
import fsSync from "node:fs";
import { loadEnvFile, resolvePaths } from "../server/config.mjs";
import { createStateStore, stateDbPath } from "../server/state.mjs";

loadEnvFile();

const { dataDir } = resolvePaths();
const STATE_DB_PATH = stateDbPath(dataDir);

if (!fsSync.existsSync(STATE_DB_PATH)) {
  console.error(`No database at ${STATE_DB_PATH} — nothing to back up.`);
  process.exit(1);
}

const characterId = process.argv[2] ?? "default";
const label = process.argv[3] ?? `Manual backup ${new Date().toISOString()}`;

const { db, stmts } = createStateStore({ dataDir });

const row = stmts.getCharacterState.get(characterId);

if (!row) {
  console.error(`No saved state found for character "${characterId}".`);
  process.exit(1);
}

const state = JSON.parse(row.state_json);
const moodboard = state?.moodboard;

if (!moodboard || typeof moodboard !== "object") {
  console.error(`Character "${characterId}" has no moodboard to back up.`);
  process.exit(1);
}

const items = Array.isArray(moodboard.items) ? moodboard.items : [];
const moodboardJson = JSON.stringify(moodboard);
const sizeMb = (moodboardJson.length / (1024 * 1024)).toFixed(2);

const result = stmts.insertMoodboardSnapshot.run(
  characterId,
  label,
  moodboardJson,
  items.length,
  Date.now(),
);

console.log(
  `Backup created: id=${result.lastInsertRowid}, character="${characterId}", items=${items.length}, size=${sizeMb} MB, label="${label}"`,
);

db.close();
