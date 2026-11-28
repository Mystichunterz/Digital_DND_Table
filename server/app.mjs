// Builds the API as an Express app over explicit paths, without listening,
// so the entrypoint and the tests can each point it wherever they need.
import express from "express";
import {
  createAssetManagerStore,
  registerAssetManagerRoutes,
} from "./asset-manager.mjs";
import { createBackupService, registerBackupRoutes } from "./backup.mjs";
import { createErrorHandler, notFoundHandler } from "./errors.mjs";
import { createJournalStore, registerJournalRoutes } from "./journal.mjs";
import {
  createStateStore,
  registerStateRoutes,
  registerMoodboardSnapshotRoutes,
} from "./state.mjs";

export const DEFAULT_JSON_LIMIT = "2mb";
// A state document embeds the moodboard's images, so it gets real room.
export const LARGE_JSON_LIMIT = "100mb";

// options: dataDir (SQLite database), notesDir (journal .md files),
// manifestPath + assetRoot (asset manager), and optionally a console-like
// logger. Returns the app and a close() that releases the database.
export const createApp = ({
  dataDir,
  notesDir,
  manifestPath,
  assetRoot,
  logger = console,
} = {}) => {
  for (const [name, value] of Object.entries({
    dataDir,
    notesDir,
    manifestPath,
    assetRoot,
  })) {
    if (typeof value !== "string" || !value) {
      throw new TypeError(`createApp: "${name}" must be a path.`);
    }
  }

  const assetManager = createAssetManagerStore({
    manifestPath,
    assetRoot,
    logger,
  });
  assetManager.ensureManifestExists();

  const journal = createJournalStore({ notesDir, logger });
  journal.ensureNotesDirectoryExists();

  const stateStore = createStateStore({ dataDir });
  const backup = createBackupService({ stateStore, journal });

  const app = express();

  // Only the routes that carry a whole character state get the large body
  // limit. Their parser runs first; the default one below then finds the
  // body already read and steps aside.
  const largeJson = express.json({ limit: LARGE_JSON_LIMIT });
  app.put("/api/state/:characterId", largeJson);
  app.patch("/api/state/:characterId", largeJson);
  app.post("/api/backup/restore", largeJson);
  app.use(express.json({ limit: DEFAULT_JSON_LIMIT }));

  registerAssetManagerRoutes(app, assetManager);
  registerStateRoutes(app, stateStore);
  registerMoodboardSnapshotRoutes(app, stateStore);
  registerJournalRoutes(app, journal);
  registerBackupRoutes(app, { ...backup, logger });

  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger }));

  return { app, close: stateStore.close };
};
