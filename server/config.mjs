// Environment handling shared by the API entrypoint and the CLI scripts, so
// they always agree on where the data lives.
import path from "node:path";

const DEFAULT_PORT = 5180;

// Optional .env in the project root (see .env.example). Variables already
// set in the environment win over the file.
export const loadEnvFile = () => {
  try {
    process.loadEnvFile();
  } catch {
    // No .env — defaults apply.
  }
};

// DATA_DIR and NOTES_DIR may be absolute or relative to the project root.
export const resolvePaths = ({
  env = process.env,
  rootDir = process.cwd(),
} = {}) => ({
  dataDir: path.resolve(rootDir, env.DATA_DIR || "data"),
  notesDir: path.resolve(rootDir, env.NOTES_DIR || "notes"),
  manifestPath: path.join(rootDir, "src", "data", "actions-manifest.json"),
  assetRoot: path.join(rootDir, "src", "assets", "actions"),
});

// The API has no authentication and writes files into the project, so by
// default it only answers on this machine. Set API_HOST=0.0.0.0 to reach it
// from other devices on the network.
export const DEFAULT_HOST = "127.0.0.1";

export const resolveHost = (env = process.env) =>
  (env.API_HOST || "").trim() || DEFAULT_HOST;

// ASSET_MANAGER_PORT is the variable's pre-rename name.
export const resolvePort = (env = process.env) => {
  const raw = env.API_PORT || env.ASSET_MANAGER_PORT || DEFAULT_PORT;
  const port = Number(raw);

  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid API port: "${raw}".`);
  }

  return port;
};
