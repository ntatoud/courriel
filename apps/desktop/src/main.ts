import path from "node:path";

import { app, dialog, net, protocol, session } from "electron";

import { AGENTS_COOKIE } from "@courriel/contracts/agents";
import { m } from "@courriel/i18n/messages";
import type { Locale } from "@courriel/i18n/runtime";

import { agentsDoor } from "#/agents/agents-door.ts";
import { askUser } from "#/agents/ask-user.ts";
import { pageCookies } from "#/cookies.ts";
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

const cookies = pageCookies(APP_ORIGIN);

const serve = serveApp({
  clientDirectory: path.join(WEB, "client"),
  cookies: cookies.read,
  languages: () => app.getPreferredSystemLanguages(),
  loadServer,
  storeCookies: cookies.store,
});

const askDevServer = async (request: Request) => {
  const headers = new Headers(request.headers);
  headers.set("cookie", await pageCookies(origin).read());

  return await fetch(new Request(request, { headers }));
};

const keepAgentsOut = async (locale: Locale) => {
  await session.defaultSession.cookies.remove(origin, AGENTS_COOKIE);
  await dialog.showMessageBox({
    detail: m.desktop_agents_failed_detail({}, { locale }),
    message: m.desktop_agents_failed({}, { locale }),
    type: "error",
  });
};

const PAGE_MAY = new Set(["clipboard-sanitized-write", "notifications"]);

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
      answer(PAGE_MAY.has(permission));
    }
  );

  let shown: Locale = "en";
  const options = { hidden: isAgentRun, language: () => shown };

  const agents = agentsDoor({
    answer: devServerUrl === undefined ? serve : askDevServer,
    ask: askUser(origin, options),
    origin,
  });

  await followPreferences(origin, {
    onAgents: (areIn) => {
      agents.set(areIn).catch(async () => {
        if (areIn) {
          await keepAgentsOut(shown);
        }
      });
    },
    onLocale: (locale) => {
      shown = locale;
      setMenu(locale);
    },
  });
  openWindow(origin, options);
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
    app.quit();
  });
  // WARNING: never await it at the top level: Electron is ready only once this module has run.
  void app.whenReady().then(start);
} else {
  app.quit();
}
