import { spawn } from "node:child_process";
import { once } from "node:events";

import { defineConfig } from "vite-plus";
import type { PackUserConfig } from "vite-plus/pack";

const devElectron = process.env.COURRIEL_DEV_ELECTRON;

const shared: PackUserConfig = {
  dts: false,
  fixedExtension: false,
  platform: "node",
};

const main: PackUserConfig = {
  ...shared,
  clean: true,
  deps: {
    alwaysBundle: /^(?!electron$|node:|#web-server$)/u,
    neverBundle: ["electron", "#web-server"],
    onlyBundle: false,
  },
  entry: ["src/main.ts"],
  outDir: "dist",
};

const mcp: PackUserConfig = {
  ...shared,
  clean: false,
  deps: { alwaysBundle: /^(?!node:)/u, onlyBundle: false },
  entry: ["src/mcp.ts"],
  outDir: "dist",
};

if (devElectron !== undefined) {
  let closed: Promise<unknown> = Promise.resolve();

  main.onSuccess = async (_config, signal) => {
    // WARNING: an Electron started before the last one has quit finds the single instance lock taken, and quits.
    await closed;

    if (signal.aborted) {
      return;
    }

    const electron = spawn(devElectron, ["."], { stdio: "inherit" });

    closed = once(electron, "exit");
    signal.addEventListener("abort", () => {
      electron.kill();
    });
  };
}

const web: PackUserConfig = {
  ...shared,
  clean: false,
  copy: [{ from: "../web/dist/client", to: "dist/web" }],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  deps: { alwaysBundle: /^(?!node:)/u, onlyBundle: false },
  entry: { server: "../web/dist/server/server.js" },
  outDir: "dist/web",
};

export default defineConfig({
  pack: devElectron === undefined ? [main, mcp, web] : [main, mcp],
  run: {
    tasks: {
      build: { cache: false, command: "vp pack", dependsOn: ["web#build"] },
      dev: {
        cache: false,
        command: "node scripts/dev.ts",
        dependsOn: ["@courriel/i18n#compile"],
      },
      dist: {
        cache: false,
        command: "electron-builder --publish never",
        dependsOn: ["build"],
      },
      start: { cache: false, command: "electron .", dependsOn: ["build"] },
    },
  },
});
