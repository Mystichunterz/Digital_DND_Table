/// <reference types="vitest/config" />
import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Read the same .env as the API server so the proxy follows its port.
  const env = loadEnv(mode, process.cwd(), "");
  const apiPort = env.API_PORT || env.ASSET_MANAGER_PORT || 5180;

  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      proxy: {
        "/api": {
          // 127.0.0.1 rather than "localhost": the API binds IPv4 loopback
          // and Node may resolve localhost to ::1 first.
          target: `http://127.0.0.1:${apiPort}`,
          changeOrigin: true,
        },
      },
    },
    build: {
      // Icons are emitted as files (Vite still inlines anything under 4 KB).
      // Inlining all of them as base64 made the entry chunk 600 KB that gzip
      // could not shrink; tiles have a fixed size, so nothing shifts while
      // an icon loads, and actionsCatalog warms the cache when idle.
      rollupOptions: {
        output: {
          manualChunks: {
            react: ["react", "react-dom", "react-router-dom"],
            // Action / spell catalogs and the conditions table are
            // chunky static data shared between ActionsPanel and the
            // spellbook overlay. Pulling them into their own chunk
            // keeps the boot path lean and lets the browser cache
            // them across panel reloads.
            "actions-data": [
              "./src/data/actionsCatalog",
              "./src/data/character/spellbookTabs",
              "./src/data/conditionsCatalog",
              "./src/data/actions-manifest.json",
            ],
          },
        },
      },
    },
    test: {
      environment: "jsdom",
      globals: false,
      setupFiles: ["./src/test/setup.js"],
      include: [
        "src/**/*.{test,spec}.{js,jsx}",
        "server/**/*.{test,spec}.mjs",
        "scripts/**/*.{test,spec}.mjs",
      ],
    },
  };
});
