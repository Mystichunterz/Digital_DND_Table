// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolvePaths, resolvePort } from "./config.mjs";

describe("resolvePaths", () => {
  const rootDir = path.resolve("project", "root");

  it("defaults to data/ and notes/ under the project root", () => {
    expect(resolvePaths({ env: {}, rootDir })).toEqual({
      dataDir: path.join(rootDir, "data"),
      notesDir: path.join(rootDir, "notes"),
      manifestPath: path.join(rootDir, "src", "data", "actions-manifest.json"),
      assetRoot: path.join(rootDir, "src", "assets", "actions"),
    });
  });

  it("resolves relative DATA_DIR and NOTES_DIR against the project root", () => {
    const paths = resolvePaths({
      env: { DATA_DIR: "var/db", NOTES_DIR: "../shared-notes" },
      rootDir,
    });

    expect(paths.dataDir).toBe(path.join(rootDir, "var", "db"));
    expect(paths.notesDir).toBe(path.join(rootDir, "..", "shared-notes"));
  });

  it("takes absolute DATA_DIR and NOTES_DIR as they are", () => {
    const dataDir = path.resolve("elsewhere", "data");
    const notesDir = path.resolve("elsewhere", "notes");

    const paths = resolvePaths({
      env: { DATA_DIR: dataDir, NOTES_DIR: notesDir },
      rootDir,
    });

    expect(paths.dataDir).toBe(dataDir);
    expect(paths.notesDir).toBe(notesDir);
  });

  it("treats empty overrides as unset", () => {
    const paths = resolvePaths({
      env: { DATA_DIR: "", NOTES_DIR: "" },
      rootDir,
    });

    expect(paths.dataDir).toBe(path.join(rootDir, "data"));
    expect(paths.notesDir).toBe(path.join(rootDir, "notes"));
  });

  it("never lets the overrides move the asset manager's files", () => {
    const paths = resolvePaths({
      env: { DATA_DIR: "/tmp/x", NOTES_DIR: "/tmp/y" },
      rootDir,
    });

    expect(paths.manifestPath).toBe(
      path.join(rootDir, "src", "data", "actions-manifest.json"),
    );
    expect(paths.assetRoot).toBe(
      path.join(rootDir, "src", "assets", "actions"),
    );
  });

  it("reads the real environment and working directory by default", () => {
    expect(resolvePaths().manifestPath).toBe(
      path.join(process.cwd(), "src", "data", "actions-manifest.json"),
    );
  });
});

describe("resolvePort", () => {
  it("defaults to 5180", () => {
    expect(resolvePort({})).toBe(5180);
  });

  it("prefers API_PORT over the legacy ASSET_MANAGER_PORT", () => {
    expect(resolvePort({ API_PORT: "6001", ASSET_MANAGER_PORT: "6002" })).toBe(
      6001,
    );
    expect(resolvePort({ ASSET_MANAGER_PORT: "6002" })).toBe(6002);
    expect(resolvePort({ API_PORT: "", ASSET_MANAGER_PORT: "6002" })).toBe(
      6002,
    );
  });

  it.each(["abc", "51x80", "-1", "65536", "80.5"])(
    "rejects the port %s",
    (value) => {
      expect(() => resolvePort({ API_PORT: value })).toThrow(
        `Invalid API port: "${value}".`,
      );
    },
  );
});
