import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { Schema } from "effect";

import { m } from "@courriel/i18n/messages";

import { pageHead } from "#/modules/app/page-title.ts";
import { ComposeProvider } from "#/modules/compose/compose-provider.tsx";
import { AgentWatch } from "#/modules/desktop/agent-watch.tsx";
import { CATCH_INSTALL_PROMPT } from "#/modules/pwa/install-prompt.ts";
import { RootDocument } from "#/modules/root/root-document.tsx";
import { SettingsDialog } from "#/modules/settings/settings-dialog.tsx";
import { SettingsSearch } from "#/modules/settings/settings-place.ts";
import type { RouterContext } from "#/router.tsx";

import "#/styles.css";

const REGISTER_SERVICE_WORKER = `if (!navigator.userAgent.includes("Electron/")) addEventListener("load", () => navigator.serviceWorker?.register("/sw.js").catch(() => null));`;

const App = () => (
  <ComposeProvider>
    <AgentWatch />
    <Outlet />
    <SettingsDialog place={Route.useSearch().settings} />
  </ComposeProvider>
);

const searchOptions = {
  validateSearch: Schema.toStandardSchemaV1(SettingsSearch),
};

export const Route = createRootRouteWithContext<RouterContext>()({
  ...searchOptions,
  beforeLoad: async ({ context }) => {
    await context.restoring;
  },
  component: App,

  head: ({ match }) => ({
    links: [
      {
        crossOrigin: "use-credentials",
        href: "/manifest.webmanifest",
        rel: "manifest",
      },
      { href: "/icons/icon.svg", rel: "icon", type: "image/svg+xml" },
      { href: "/apple-touch-icon.png", rel: "apple-touch-icon" },
    ],
    meta: [
      { charSet: "utf-8" },
      {
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
        name: "viewport",
      },
      { content: m.app_description(), name: "description" },
      {
        content: "black-translucent",
        name: "apple-mobile-web-app-status-bar-style",
      },
      ...pageHead(match.search).meta,
    ],
    scripts: [
      { children: CATCH_INSTALL_PROMPT },
      ...(import.meta.env.PROD ? [{ children: REGISTER_SERVICE_WORKER }] : []),
    ],
  }),
  shellComponent: RootDocument,
});
