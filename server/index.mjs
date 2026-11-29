// Local API entrypoint: reads the environment, builds the app, listens.
import { createApp } from "./app.mjs";
import {
  loadEnvFile,
  resolveHost,
  resolvePaths,
  resolvePort,
} from "./config.mjs";

loadEnvFile();

let port;

try {
  port = resolvePort();
} catch (error) {
  console.error(`[api] ${error.message}`);
  process.exit(1);
}

const host = resolveHost();
const { app, close } = createApp(resolvePaths());

// Express hands a failed listen (port already in use, ...) to this callback
// instead of throwing, so it has to check before announcing anything.
const server = app.listen(port, host, (error) => {
  if (error) {
    console.error(
      `[api] could not listen on ${host}:${port}: ${error.message}`,
    );
    close();
    process.exit(1);
  }

  console.log(`[api] listening on http://${host}:${port}`);
});

const shutdown = () => {
  server.close(() => {
    close();
    process.exit(0);
  });
  // Keep-alive connections would otherwise hold the server open.
  server.closeAllConnections();
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
