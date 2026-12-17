import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";

import { pageTitle } from "#/modules/app/page-title.ts";
import { ComposeProvider } from "#/modules/compose/compose-provider.tsx";
import { AgentWatch } from "#/modules/desktop/agent-watch.tsx";
import { CATCH_INSTALL_PROMPT } from "#/modules/pwa/install-prompt.ts";
import { RootDocument } from "#/modules/root/root-document.tsx";
import type { RouterContext } from "#/router.tsx";

import "#/styles.css";

const REGISTER_SERVICE_WORKER = `if (!navigator.userAgent.includes("Electron/")) addEventListener("load", () => navigator.serviceWorker?.register("/sw.js").catch(() => null));`;

export const Route = createRootRouteWithContext<RouterContext>()({
  component: () => (
    <ComposeProvider>
      <AgentWatch />
      <Outlet />
    </ComposeProvider>
  ),
  head: () => ({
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
      { title: pageTitle() },
    ],
    scripts: [
      { children: CATCH_INSTALL_PROMPT },
      ...(import.meta.env.PROD ? [{ children: REGISTER_SERVICE_WORKER }] : []),
    ],
  }),
  shellComponent: RootDocument,
});
