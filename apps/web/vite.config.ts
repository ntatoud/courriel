import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";

import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { msw } from "msw/vite";
import { defineConfig } from "vite-plus";
import type { Plugin } from "vite-plus";

import { testBrowser } from "@courriel/ui/testing/browser";

import lint from "./oxlint.config.ts";
import { serviceWorker } from "./src/modules/pwa/service-worker-plugin.ts";

const loadApiOnStart = () =>
  ({
    configureServer: async (server) => {
      // WARNING: Vitest starts this server too, and needs no API.
      if (process.env.VITEST !== undefined) {
        return;
      }

      await server.ssrLoadModule("@courriel/server/handler");
    },
    name: "courriel:load-api-on-start",
  }) satisfies Plugin;

const TEMPORARY_REDIRECT = 307;

const redirectToPortless = () =>
  ({
    configureServer: (server) => {
      const portlessUrl = process.env.PORTLESS_URL;

      if (portlessUrl === undefined) {
        return;
      }

      const portless = new URL(portlessUrl);

      server.middlewares.use((req, res, next) => {
        if (req.headers.host === portless.host) {
          next();

          return;
        }

        res.writeHead(TEMPORARY_REDIRECT, {
          location: new URL(req.url ?? "/", portless).href,
        });
        res.end();
      });
    },
    name: "courriel:redirect-to-portless",
  }) satisfies Plugin;

const MAX_TEST_WORKERS = 4;

export default defineConfig({
  experimental: { bundledDev: process.env.VITEST === undefined },
  lint,
  plugins: [
    // WARNING: console piping echoes a server error to the browser and back without end.
    devtools({ consolePiping: { enabled: false } }),
    tailwindcss(),
    paraglideVitePlugin({
      outdir: fileURLToPath(
        new URL("../../packages/i18n/src/paraglide", import.meta.url)
      ),
      project: fileURLToPath(
        new URL("../../packages/i18n/project.inlang", import.meta.url)
      ),
    }),
    loadApiOnStart(),
    redirectToPortless(),
    tanstackStart({
      router: { routeFileIgnorePattern: String.raw`\.test\.tsx?$` },
    }),
    viteReact({ compiler: true }),
    serviceWorker(),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000, strictPort: process.env.VITEST === undefined },
  test: {
    maxWorkers: Math.max(
      1,
      Math.min(MAX_TEST_WORKERS, availableParallelism() - 1)
    ),
    projects: [
      {
        extends: true,
        test: {
          include: ["src/**/*.test.ts"],
          name: "node",
        },
      },
      {
        extends: true,
        plugins: [msw({ mode: "worker-only" })],
        test: {
          browser: testBrowser,
          include: ["src/**/*.test.tsx"],
          name: "browser",
          setupFiles: ["src/styles.css", "src/lib/test-setup.ts"],
        },
      },
    ],
  },
});
