// Fixtures for the server tests: the real app on an ephemeral port, backed
// entirely by a throwaway directory under the OS temp dir. Nothing here
// goes near the repo's own data/, notes/ or src/.
import { execFile } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApp } from "./app.mjs";

export const makeTempDir = () =>
  fs.mkdtemp(path.join(os.tmpdir(), "dnd-table-test-"));

// Retries because Windows can briefly hold on to a just-closed file.
export const removeDir = (directoryPath) =>
  fs.rm(directoryPath, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 50,
  });

// A console stand-in that records what was logged instead of printing it.
export const createRecordingLogger = () => {
  const calls = { error: [], warn: [], log: [] };

  return {
    calls,
    error: (...args) => calls.error.push(args),
    warn: (...args) => calls.warn.push(args),
    log: (...args) => calls.log.push(args),
  };
};

// Resolves once Date.now() has moved on, so two writes made either side of
// it are guaranteed distinct, ordered timestamps.
export const nextMillisecond = async () => {
  const start = Date.now();

  while (Date.now() <= start) {
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
};

// Runs a script with this Node binary, from `cwd`, and resolves to
// { exitCode, stdout, stderr } whether it succeeds or not. DATA_DIR and
// NOTES_DIR are never inherited from the test run; pass them in `env`.
export const runNodeScript = (scriptPath, args, { cwd, env = {} }) => {
  const {
    DATA_DIR: _dataDir,
    NOTES_DIR: _notesDir,
    ...inherited
  } = process.env;

  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [scriptPath, ...args],
      { cwd, env: { ...inherited, ...env } },
      (error, stdout, stderr) => {
        const failedCode = typeof error?.code === "number" ? error.code : 1;

        resolve({ exitCode: error ? failedCode : 0, stdout, stderr });
      },
    );
  });
};

// Starts `app` on a free loopback port. Returns its base URL and a stop().
export const listen = async (app) => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");

  return {
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    stop: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
};

// fetch() against baseUrl. `json` is sent as a JSON body; `body` + `headers`
// are passed through for anything else. Resolves to { status, headers, body },
// with the body parsed when the response is JSON and left as text otherwise.
export const createClient = (baseUrl) => {
  const request = async (method, pathname, { json, body, headers } = {}) => {
    const response = await fetch(`${baseUrl}${pathname}`, {
      method,
      headers: {
        ...(json === undefined ? {} : { "Content-Type": "application/json" }),
        ...headers,
      },
      body: json === undefined ? body : JSON.stringify(json),
    });
    const text = await response.text();
    const isJson = (response.headers.get("content-type") ?? "").includes(
      "application/json",
    );

    return {
      status: response.status,
      headers: response.headers,
      body: isJson ? JSON.parse(text) : text,
    };
  };

  return {
    request,
    get: (pathname) => request("GET", pathname),
    post: (pathname, json) => request("POST", pathname, { json }),
    put: (pathname, json) => request("PUT", pathname, { json }),
    patch: (pathname, json) => request("PATCH", pathname, { json }),
    delete: (pathname) => request("DELETE", pathname),
  };
};

// createApp() paths laid out under rootDir the way the real project lays
// them out under its own root.
export const projectPaths = (rootDir) => ({
  dataDir: path.join(rootDir, "data"),
  notesDir: path.join(rootDir, "notes"),
  manifestPath: path.join(rootDir, "src", "data", "actions-manifest.json"),
  assetRoot: path.join(rootDir, "src", "assets", "actions"),
});

// Runs task(client) against an app over `paths`, then shuts the app down
// again and leaves its files where they are.
export const withApp = async (paths, task) => {
  const { app, close } = createApp({
    ...paths,
    logger: createRecordingLogger(),
  });
  const server = await listen(app);

  try {
    return await task(createClient(server.baseUrl));
  } finally {
    await server.stop();
    close();
  }
};

// Boots the app over fresh temp directories. `seed(paths)` runs before the
// app is created, for tests that need files in place at startup.
// Returns the client helpers plus { rootDir, paths, baseUrl, logger, stop };
// stop() shuts everything down and deletes the temp directory.
export const startTestServer = async ({ seed } = {}) => {
  const rootDir = await makeTempDir();
  const paths = projectPaths(rootDir);

  await seed?.(paths);

  const logger = createRecordingLogger();
  const { app, close } = createApp({ ...paths, logger });
  const { baseUrl, stop: stopListening } = await listen(app);

  return {
    ...createClient(baseUrl),
    rootDir,
    paths,
    baseUrl,
    logger,
    stop: async () => {
      await stopListening();
      close();
      await removeDir(rootDir);
    },
  };
};
