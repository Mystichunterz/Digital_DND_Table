// @vitest-environment node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  makeTempDir,
  projectPaths,
  removeDir,
  runNodeScript,
  withApp,
} from "../server/test-utils.mjs";

const SCRIPT = fileURLToPath(new URL("./backup.mjs", import.meta.url));
const BACKUP_FILE = /^backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.json$/;

let rootDir;

beforeEach(async () => {
  rootDir = await makeTempDir();
});

afterEach(async () => {
  await removeDir(rootDir);
});

// Fills an install with a character, a snapshot and a note through the API,
// and returns what GET /api/backup makes of it.
const seedInstall = (paths) =>
  withApp(paths, async (client) => {
    await client.put("/api/state/sariel", {
      sheet: { name: "Sariel" },
      moodboard: { items: [{ id: "a" }] },
    });
    await client.post("/api/state/sariel/moodboard/snapshots", {
      label: "Act one",
    });
    await client.post("/api/journal/notes", {
      title: "Session One",
      body: "We met in a tavern.\n",
    });

    return (await client.get("/api/backup")).body;
  });

// The backups written into `directory`, parsed.
const readBackups = async (directory) => {
  const backupDir = path.join(directory, "backups");
  const names = await fs.readdir(backupDir);

  return Promise.all(
    names.map(async (name) => ({
      name,
      document: JSON.parse(
        await fs.readFile(path.join(backupDir, name), "utf8"),
      ),
    })),
  );
};

describe("npm run backup", () => {
  it("writes the same document the API exports", async () => {
    const exported = await seedInstall(projectPaths(rootDir));

    const result = await runNodeScript(SCRIPT, [], { cwd: rootDir });

    expect(result.exitCode).toBe(0);
    const backups = await readBackups(rootDir);
    expect(backups).toHaveLength(1);
    expect(backups[0].name).toMatch(BACKUP_FILE);
    expect(backups[0].document).toEqual({
      ...exported,
      exportedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/),
    });
    expect(backups[0].document.characters).toHaveLength(1);
    expect(backups[0].document.moodboardSnapshots).toHaveLength(1);
    expect(backups[0].document.notes).toHaveLength(1);
    expect(result.stdout).toContain(backups[0].name);
    expect(result.stdout).toContain("characters=1, snapshots=1, notes=1");
  });

  it("produces a backup the API can restore", async () => {
    await seedInstall(projectPaths(rootDir));
    await runNodeScript(SCRIPT, [], { cwd: rootDir });
    const [{ document }] = await readBackups(rootDir);
    const freshDir = path.join(rootDir, "fresh-install");

    await withApp(projectPaths(freshDir), async (client) => {
      const restore = await client.post("/api/backup/restore", document);

      expect(restore.body).toEqual({
        ok: true,
        restored: { characters: 1, snapshots: 1, notes: 1 },
      });
      expect((await client.get("/api/state/sariel")).body.sheet).toEqual({
        name: "Sariel",
      });
    });
  });

  it("honours DATA_DIR and NOTES_DIR, absolute or relative", async () => {
    const elsewhere = {
      ...projectPaths(rootDir),
      dataDir: path.join(rootDir, "elsewhere", "db"),
      notesDir: path.join(rootDir, "elsewhere", "journal"),
    };
    await seedInstall(elsewhere);
    const workDir = path.join(rootDir, "work");
    await fs.mkdir(workDir);

    const result = await runNodeScript(SCRIPT, [], {
      cwd: workDir,
      env: {
        DATA_DIR: elsewhere.dataDir,
        NOTES_DIR: path.join("..", "elsewhere", "journal"),
      },
    });

    expect(result.exitCode).toBe(0);
    const [{ document }] = await readBackups(workDir);
    expect(document.characters.map((character) => character.id)).toEqual([
      "sariel",
    ]);
    expect(document.notes).toHaveLength(1);
    // Nothing was created at the default locations.
    expect(await fs.readdir(workDir)).toEqual(["backups"]);
  });

  it("reads the overrides from a .env file too", async () => {
    await seedInstall({
      ...projectPaths(rootDir),
      dataDir: path.join(rootDir, "custom-data"),
    });
    await fs.writeFile(
      path.join(rootDir, ".env"),
      "DATA_DIR=custom-data\n",
      "utf8",
    );

    const result = await runNodeScript(SCRIPT, [], { cwd: rootDir });

    expect(result.exitCode).toBe(0);
    const [{ document }] = await readBackups(rootDir);
    expect(document.characters).toHaveLength(1);
  });

  it("never overwrites an earlier backup", async () => {
    await seedInstall(projectPaths(rootDir));

    await runNodeScript(SCRIPT, [], { cwd: rootDir });
    await runNodeScript(SCRIPT, [], { cwd: rootDir });

    const names = (await readBackups(rootDir)).map((backup) => backup.name);
    expect(names).toHaveLength(2);
    expect(new Set(names).size).toBe(2);
    for (const name of names) expect(name).toMatch(BACKUP_FILE);
  });

  it("backs up notes alone when there is no database, without creating one", async () => {
    const notesDir = path.join(rootDir, "notes");
    await fs.mkdir(notesDir);
    await fs.writeFile(
      path.join(notesDir, "lonely.md"),
      "---\ntitle: Lonely\n---\nJust me.\n",
      "utf8",
    );

    const result = await runNodeScript(SCRIPT, [], { cwd: rootDir });

    expect(result.exitCode).toBe(0);
    expect(result.stderr).toContain("backing up notes only");
    const [{ document }] = await readBackups(rootDir);
    expect(document).toMatchObject({
      characters: [],
      moodboardSnapshots: [],
      notes: [
        { id: "lonely", markdown: "---\ntitle: Lonely\n---\nJust me.\n" },
      ],
    });
    expect((await fs.readdir(rootDir)).sort()).toEqual(["backups", "notes"]);
  });

  it("reports note files it has to leave out", async () => {
    const notesDir = path.join(rootDir, "notes");
    await fs.mkdir(notesDir);
    await fs.writeFile(path.join(notesDir, "fine.md"), "ok\n", "utf8");
    await fs.writeFile(path.join(notesDir, "Not Fine.md"), "stray\n", "utf8");

    const result = await runNodeScript(SCRIPT, [], { cwd: rootDir });

    expect(result.exitCode).toBe(0);
    expect(result.stderr).toContain('"Not Fine.md"');
    expect(result.stdout).toContain("notes=1");
  });

  it("fails, creating nothing, when there is nothing to back up", async () => {
    const result = await runNodeScript(SCRIPT, [], { cwd: rootDir });

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("nothing to back up");
    expect(await fs.readdir(rootDir)).toEqual([]);
  });
});
