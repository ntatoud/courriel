import path from "node:path";

import { app, BrowserWindow, net, protocol, session } from "electron";

import { takeDevIdentity } from "#/dev-identity.ts";
import { setMenu } from "#/menu.ts";
import { followPreferences } from "#/preferences.ts";
import { serveApp } from "#/serve-app.ts";
import { focusWindow, openWindow } from "#/window.ts";

// WARNING: a custom scheme keeps no cookie, so the page gets an https origin, answered in process and never over the network.
const APP_ORIGIN = "https://courriel.localhost";

const WEB = path.join(import.meta.dirname, "web");

const devServerUrl = app.isPackaged
  ? undefined
  : process.env.COURRIEL_DEV_SERVER_URL;

const isAgentRun = !app.isPackaged && Boolean(process.env.AI_AGENT);

const origin = devServerUrl ?? APP_ORIGIN;

const loadServer = async () => {
  const { default: server } = await import("#web-server");

  return server;
};

const cookies = async () => {
  const stored = await session.defaultSession.cookies.get({ url: APP_ORIGIN });

  return stored.map(({ name, value }) => `${name}=${value}`).join("; ");
};

const serve = serveApp({
  clientDirectory: path.join(WEB, "client"),
  cookies,
  languages: () => app.getPreferredSystemLanguages(),
  loadServer,
});

const start = async () => {
  if (devServerUrl === undefined) {
    protocol.handle("https", async (request) =>
      new URL(request.url).origin === APP_ORIGIN
        ? await serve(request)
        : await net.fetch(request, { bypassCustomProtocolHandlers: true })
    );
  }

  session.defaultSession.setPermissionRequestHandler(
    (_contents, permission, answer) => {
      answer(permission === "clipboard-sanitized-write");
    }
  );

  await followPreferences(origin, setMenu);
  await openWindow(origin, { hidden: isAgentRun });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void openWindow(origin, { hidden: isAgentRun });
    }
  });
};

if (devServerUrl !== undefined) {
  takeDevIdentity();
}

if (isAgentRun) {
  // WARNING: with a shared profile, the single instance lock makes this run focus the human's window, or keeps their app from opening.
  app.setPath(
    "userData",
    path.join(app.getAppPath(), "node_modules/.cache/agent-profile")
  );
  app.dock?.hide();
}

if (app.requestSingleInstanceLock()) {
  app.on("second-instance", focusWindow);
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
  // WARNING: never await it at the top level: Electron is ready only once this module has run.
  void app.whenReady().then(start);
} else {
  app.quit();
}
