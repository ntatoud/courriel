import { defineConfig } from "vite-plus";
import type { PackUserConfig } from "vite-plus/pack";

const isDev = process.env.COURRIEL_DEV_SERVER_URL !== undefined;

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

if (isDev) {
  main.onSuccess = "electron .";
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
  pack: isDev ? [main] : [main, web],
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
