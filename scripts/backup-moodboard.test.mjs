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

const SCRIPT = fileURLToPath(
  new URL("./backup-moodboard.mjs", import.meta.url),
);
const SNAPSHOTS = "/api/state/default/moodboard/snapshots";

let rootDir;

beforeEach(async () => {
  rootDir = await makeTempDir();
});

afterEach(async () => {
  await removeDir(rootDir);
});

const saveState = (paths, characterId, state) =>
  withApp(paths, (client) => client.put(`/api/state/${characterId}`, state));

const listSnapshots = (paths, url = SNAPSHOTS) =>
  withApp(paths, async (client) => (await client.get(url)).body.snapshots);

describe("npm run backup:moodboard", () => {
  it("snapshots the default character's moodboard", async () => {
    const paths = projectPaths(rootDir);
    await saveState(paths, "default", {
      moodboard: { items: [{ id: "a" }, { id: "b" }] },
    });

    const result = await runNodeScript(SCRIPT, [], { cwd: rootDir });

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('character="default", items=2');
    const snapshots = await listSnapshots(paths);
    expect(snapshots).toEqual([
      {
        id: expect.any(Number),
        label: expect.stringMatching(/^Manual backup \d{4}-\d{2}-\d{2}T/),
        itemCount: 2,
        createdAt: expect.any(Number),
      },
    ]);
  });

  it("takes a character id and a label", async () => {
    const paths = projectPaths(rootDir);
    await saveState(paths, "thorn", { moodboard: { items: [] } });

    const result = await runNodeScript(SCRIPT, ["thorn", "Before the heist"], {
      cwd: rootDir,
    });

    expect(result.exitCode).toBe(0);
    const snapshots = await listSnapshots(
      paths,
      "/api/state/thorn/moodboard/snapshots",
    );
    expect(snapshots.map((snapshot) => snapshot.label)).toEqual([
      "Before the heist",
    ]);
  });

  it("honours DATA_DIR", async () => {
    const paths = {
      ...projectPaths(rootDir),
      dataDir: path.join(rootDir, "elsewhere"),
    };
    await saveState(paths, "default", { moodboard: { items: ["x"] } });

    const result = await runNodeScript(SCRIPT, [], {
      cwd: rootDir,
      env: { DATA_DIR: "elsewhere" },
    });

    expect(result.exitCode).toBe(0);
    expect(await listSnapshots(paths)).toHaveLength(1);
    expect(await fs.readdir(rootDir)).not.toContain("data");
  });

  it("fails without creating a database when there is none", async () => {
    const result = await runNodeScript(SCRIPT, [], { cwd: rootDir });

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("nothing to back up");
    expect(await fs.readdir(rootDir)).toEqual([]);
  });

  it("fails for a character that has no saved state", async () => {
    const paths = projectPaths(rootDir);
    await saveState(paths, "default", { moodboard: { items: [] } });

    const result = await runNodeScript(SCRIPT, ["nobody"], { cwd: rootDir });

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(
      'No saved state found for character "nobody"',
    );
  });

  it("fails for a character that has no moodboard", async () => {
    const paths = projectPaths(rootDir);
    await saveState(paths, "default", { hp: 12 });

    const result = await runNodeScript(SCRIPT, [], { cwd: rootDir });

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("has no moodboard to back up");
    expect(await listSnapshots(paths)).toEqual([]);
  });
});
