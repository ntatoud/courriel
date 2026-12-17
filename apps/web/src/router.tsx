import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { createRouter as createTanStackRouter } from "@tanstack/react-router";

import { NotFoundPage } from "#/modules/app/not-found-page.tsx";
import { isDesktop } from "#/modules/desktop/is-desktop.ts";
import { keepMail } from "#/modules/offline/kept-mail.ts";
import { defineLinkLanguageStrategy } from "#/modules/preferences/link-language.ts";
import { routeTree } from "#/routeTree.gen.ts";

export interface RouterContext {
  readonly queryClient: QueryClient;
  /** Settles once the mail this device kept is drawn, or the device took too long to give it. */
  readonly restoring?: Promise<void>;
}

export const getRouter = () => {
  defineLinkLanguageStrategy();

  if (isDesktop()) {
    // WARNING: the desktop app answers the API itself: without this, losing the network pauses every query.
    onlineManager.setEventListener((setOnline) => {
      setOnline(true);
    });
  }

  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000 } },
  });

  return createTanStackRouter({
    Wrap: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
    context: {
      queryClient,
      restoring: keepMail(queryClient),
    } satisfies RouterContext,
    defaultNotFoundComponent: NotFoundPage,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    pathParamsAllowedCharacters: ["@"],
    routeTree,
    scrollRestoration: true,
  });
};

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
