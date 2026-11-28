// @vitest-environment node
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.mjs";
import {
  createRecordingLogger,
  makeTempDir,
  removeDir,
  startTestServer,
  withApp,
} from "./test-utils.mjs";

const megabytes = (count) => "x".repeat(count * 1024 * 1024);

// Sends a JSON-typed body of exactly `totalBytes` filler bytes, streamed so
// the test never holds it in memory. Resolves to { status, body }.
const sendFiller = (baseUrl, method, pathname, totalBytes) =>
  new Promise((resolve, reject) => {
    const outgoing = http.request(`${baseUrl}${pathname}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        "Content-Length": totalBytes,
      },
    });

    outgoing.on("error", reject);
    outgoing.on("response", (incoming) => {
      let text = "";
      incoming.setEncoding("utf8");
      incoming.on("data", (chunk) => {
        text += chunk;
      });
      incoming.on("end", () => {
        resolve({ status: incoming.statusCode, body: JSON.parse(text) });
      });
    });

    const filler = Buffer.alloc(1024 * 1024, "x");
    let remaining = totalBytes;

    const pump = () => {
      while (remaining > 0) {
        const size = Math.min(filler.length, remaining);
        remaining -= size;

        if (!outgoing.write(filler.subarray(0, size))) {
          outgoing.once("drain", pump);
          return;
        }
      }

      outgoing.end();
    };

    pump();
  });

describe("createApp", () => {
  let rootDir;

  beforeEach(async () => {
    rootDir = await makeTempDir();
  });

  afterEach(async () => {
    await removeDir(rootDir);
  });

  const pathsIn = (directory) => ({
    dataDir: path.join(directory, "nested", "data"),
    notesDir: path.join(directory, "nested", "notes"),
    manifestPath: path.join(directory, "catalog", "actions-manifest.json"),
    assetRoot: path.join(directory, "catalog", "icons"),
  });

  it("runs in the node test environment", () => {
    // The repo's default is jsdom, which would swap in browser globals.
    expect(typeof window).toBe("undefined");
  });

  it("creates what it needs under the paths it is given, and nowhere else", async () => {
    const paths = pathsIn(rootDir);

    const { app, close } = createApp({
      ...paths,
      logger: createRecordingLogger(),
    });
    close();

    expect(typeof app).toBe("function");
    expect((await fs.readdir(rootDir)).sort()).toEqual(["catalog", "nested"]);
    expect(await fs.readdir(paths.dataDir)).toContain("state.db");
    expect((await fs.stat(paths.notesDir)).isDirectory()).toBe(true);
    expect((await fs.stat(paths.assetRoot)).isDirectory()).toBe(true);
    expect(JSON.parse(await fs.readFile(paths.manifestPath, "utf8"))).toEqual({
      version: 1,
      abilities: [],
    });
  });

  it("keeps an existing manifest", async () => {
    const paths = pathsIn(rootDir);
    const manifest = '{"version":7,"abilities":[]}';
    await fs.mkdir(path.dirname(paths.manifestPath), { recursive: true });
    await fs.writeFile(paths.manifestPath, manifest, "utf8");

    createApp({ ...paths, logger: createRecordingLogger() }).close();

    expect(await fs.readFile(paths.manifestPath, "utf8")).toBe(manifest);
  });

  it("finds its data again when restarted over the same paths", async () => {
    const paths = pathsIn(rootDir);

    const note = await withApp(paths, async (client) => {
      await client.put("/api/state/default", { hp: 12 });
      const created = await client.post("/api/journal/notes", {
        title: "Kept",
        body: "Still here.\n",
      });
      return created.body;
    });

    await withApp(paths, async (client) => {
      expect((await client.get("/api/state/default")).body).toEqual({ hp: 12 });
      expect((await client.get(`/api/journal/notes/${note.id}`)).body).toEqual(
        note,
      );
    });
  });

  it("releases the database on close(), which may be called twice", async () => {
    const paths = pathsIn(rootDir);
    const { close } = createApp({ ...paths, logger: createRecordingLogger() });

    close();
    expect(() => close()).not.toThrow();

    // Windows refuses to delete a file that is still open.
    await fs.rm(paths.dataDir, { recursive: true });
    await expect(fs.access(paths.dataDir)).rejects.toThrow();
  });

  it.each(["dataDir", "notesDir", "manifestPath", "assetRoot"])(
    "refuses to start without %s",
    async (missing) => {
      const paths = { ...pathsIn(rootDir), [missing]: undefined };

      expect(() => createApp(paths)).toThrow(`"${missing}" must be a path`);
      expect(await fs.readdir(rootDir)).toEqual([]);
    },
  );

  it("refuses to start without any options", () => {
    expect(() => createApp()).toThrow(TypeError);
  });
});

describe("the assembled API", () => {
  let api;

  beforeEach(async () => {
    api = await startTestServer();
  });

  afterEach(async () => {
    await api.stop();
  });

  it.each([
    ["PUT", "/api/state/default"],
    ["PATCH", "/api/state/default"],
    ["POST", "/api/state/default/moodboard/snapshots"],
    ["POST", "/api/journal/notes"],
    ["POST", "/api/asset-manager/abilities"],
    ["POST", "/api/backup/restore"],
  ])("answers malformed JSON sent to %s %s with 400", async (method, url) => {
    const response = await api.request(method, url, {
      body: '{"hp": 1,',
      headers: { "Content-Type": "application/json" },
    });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      message: "Request body is not valid JSON.",
    });
    expect((await api.get("/api/state/default")).body).toEqual({});
    expect(api.logger.calls.error).toEqual([]);
  });

  it("answers an unexpected failure with 500 and logs it", async () => {
    // A manifest that is no longer JSON makes the route's own code throw.
    await fs.writeFile(api.paths.manifestPath, "{ definitely not json", "utf8");

    const response = await api.get("/api/asset-manager/manifest");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: "Internal server error." });
    expect(api.logger.calls.error).toHaveLength(1);
    expect(api.logger.calls.error[0][0]).toContain(
      "GET /api/asset-manager/manifest",
    );
    expect(api.logger.calls.error[0][1]).toBeInstanceOf(SyntaxError);
  });

  it("answers a failed save with 500, not 400", async () => {
    await fs.writeFile(api.paths.manifestPath, "{ definitely not json", "utf8");

    const response = await api.post("/api/asset-manager/abilities", {
      id: "dash",
      name: "Dash",
      short: "DA",
      category: "common",
      section: "mobility",
      kind: "action",
      tier: "I",
      tone: "steel",
    });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: "Internal server error." });
  });

  it("keeps serving after a failure", async () => {
    await fs.writeFile(api.paths.manifestPath, "broken", "utf8");
    await api.get("/api/asset-manager/manifest");

    const response = await api.get("/api/state/default");

    expect(response.status).toBe(200);
  });

  it("answers an unknown route with a JSON 404", async () => {
    const response = await api.get("/api/no-such-thing");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      message: "Not found: GET /api/no-such-thing",
    });
  });

  it("answers an undecodable URL with 400, not 500", async () => {
    const response = await api.get("/api/state/%E0%A4%A");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: expect.any(String) });
    expect(api.logger.calls.error).toEqual([]);
  });

  describe("JSON body limits", () => {
    it("lets whole-state writes exceed the default limit", async () => {
      const blob = megabytes(3);

      const put = await api.put("/api/state/default", { moodboard: blob });
      const patch = await api.patch("/api/state/default", { more: blob });

      expect(put.status).toBe(200);
      expect(patch.status).toBe(200);
      const saved = (await api.get("/api/state/default")).body;
      expect(saved.moodboard).toHaveLength(blob.length);
      expect(saved.more).toHaveLength(blob.length);
    });

    it("lets a restore exceed the default limit", async () => {
      const response = await api.post("/api/backup/restore", {
        format: "digital-dnd-table-backup",
        version: 1,
        characters: [{ id: "default", state: { moodboard: megabytes(3) } }],
      });

      expect(response.status).toBe(200);
      expect(response.body.restored.characters).toBe(1);
    });

    it.each([
      ["POST", "/api/journal/notes"],
      ["PUT", "/api/journal/notes/some-note"],
      ["POST", "/api/asset-manager/abilities"],
      ["POST", "/api/state/default/moodboard/snapshots"],
      ["POST", "/api/no-such-thing"],
    ])("caps %s %s at 2 MB", async (method, url) => {
      const within = await api.request(method, url, {
        json: { padding: megabytes(1) },
      });
      const over = await api.request(method, url, {
        json: { padding: megabytes(3) },
      });

      expect(within.status).not.toBe(413);
      expect(over.status).toBe(413);
      expect(over.body).toEqual({ message: "Request body is too large." });
    });

    it.each([
      ["PUT", "/api/state/default"],
      ["PATCH", "/api/state/default"],
      ["POST", "/api/backup/restore"],
    ])(
      "caps %s %s at 100 MB",
      async (method, url) => {
        const response = await sendFiller(
          api.baseUrl,
          method,
          url,
          100 * 1024 * 1024 + 1,
        );

        expect(response.status).toBe(413);
        expect(response.body).toEqual({
          message: "Request body is too large.",
        });
      },
      30_000,
    );
  });
});
