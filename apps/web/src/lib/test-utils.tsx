import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  useSearch,
} from "@tanstack/react-router";
import { Deferred, Effect, Schema } from "effect";
import { http, passthrough } from "msw";
import { Fragment, StrictMode } from "react";
import type { ReactNode } from "react";
import { expect, onTestFinished } from "vite-plus/test";
import { cleanup, render } from "vitest-browser-react";

import { toast } from "@courriel/ui/toast";

import { worker } from "#/lib/test-worker.ts";
import { AppToaster } from "#/modules/app/undo-toast.tsx";
import { ComposeProvider } from "#/modules/compose/compose-provider.tsx";
import { AgentWatch } from "#/modules/desktop/agent-watch.tsx";
import { PreferencesProvider } from "#/modules/preferences/preferences-provider.tsx";
import { ShortcutsProvider } from "#/modules/preferences/shortcuts-provider.tsx";
import { SettingsDialog } from "#/modules/settings/settings-dialog.tsx";
import { SettingsSearch } from "#/modules/settings/settings-place.ts";

/**
 * What the API answers: a status, and a JSON body unless there is none; a
 * `file`; or nothing at all, `unreachable`, as with no network.
 */
type Answer = {
  /** Held back until it settles, for a request still pending. */
  readonly after?: Promise<void>;
} & (
  | { readonly body?: unknown; readonly status: number }
  | { readonly file: Blob }
  | { readonly unreachable: true }
);

/** The answer of an API out of reach: the request fails before any response. */
export const unreachable: Answer = { unreachable: true };

/** A request the page sent: its JSON body, and its query, are left out when it had none. */
export interface SentRequest {
  body?: unknown;
  contentType?: string;
  readonly method: string;
  readonly path: string;
  query?: Readonly<Record<string, string>>;
}

/** What an answer waits `until`, let go by the test, or at its end. */
export const heldBack = () => {
  const answered = Effect.runSync(Deferred.make<null>());

  const letGo = () => {
    Effect.runSync(Deferred.succeed(answered, null));
  };

  onTestFinished(letGo);

  return {
    letGo,
    until: Effect.runPromise(Effect.asVoid(Deferred.await(answered))),
  };
};

export const pngFile = async (name: string, width: number, height: number) => {
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext("2d")?.fillRect(0, 0, width, height);

  return new File([await canvas.convertToBlob()], name, { type: "image/png" });
};

const STORAGE_CHARS = 5_242_880;

/** Fills `localStorage`, but for `room` characters. */
export const fillStorage = (room = 10) => {
  const used = Object.entries(localStorage).join("").length;

  localStorage.setItem("filler", "x".repeat(STORAGE_CHARS - used - room));
};

const respond = (answer: Answer) => {
  if ("unreachable" in answer) {
    return Response.error();
  }

  if ("file" in answer) {
    return new Response(answer.file);
  }

  return answer.body === undefined
    ? new Response(null, { status: answer.status })
    : Response.json(answer.body, { status: answer.status });
};

/**
 * Answers the API for the test through MSW: `route` answers each request, but a
 * path that `passThrough` accepts goes to the network. Returns the requests
 * other than reads (GET), in the order they came; `reads` also gets the GETs.
 */
export const stubApi = (
  route: (request: SentRequest) => Answer | Promise<Answer>,
  {
    passThrough = () => false,
    reads,
  }: {
    readonly passThrough?: (path: string) => boolean;
    readonly reads?: SentRequest[];
  } = {}
) => {
  const sent: SentRequest[] = [];

  worker.use(
    http.all("*/api/*", async ({ request: incoming }) => {
      const url = new URL(incoming.url);
      const path = url.pathname;

      if (passThrough(path)) {
        return passthrough();
      }

      const request: SentRequest = { method: incoming.method, path };

      if (url.search !== "") {
        request.query = Object.fromEntries(url.searchParams);
      }

      const contentType = incoming.headers.get("content-type");

      if (contentType !== null && !/json|text/u.test(contentType)) {
        request.body = await incoming.blob();
        request.contentType = contentType;
      } else {
        const text = await incoming.text();

        if (text !== "") {
          request.body = JSON.parse(text);
        }
      }

      if (request.method === "GET") {
        reads?.push(request);
      } else {
        sent.push(request);
      }

      const answer = await route(request);
      await answer.after;

      return respond(answer);
    })
  );
  onTestFinished(() => {
    worker.resetHandlers();
  });

  return sent;
};

const TOAST_EXIT_WAIT_MS = 5000;

const Root = () => (
  <ShortcutsProvider>
    <ComposeProvider>
      <AgentWatch />
      <Outlet />
      <SettingsDialog place={useSearch({ strict: false }).settings} />
    </ComposeProvider>
  </ShortcutsProvider>
);

/**
 * Mounts `routes` (a component per path) under a memory router at `at`, with the
 * Toaster when `toasts`, and returns the router. No delay before a retry.
 */
export const renderRoutes = async (
  routes: Readonly<Record<string, () => ReactNode>>,
  {
    at = "/",
    isStrict = false,
    toasts = false,
    client = new QueryClient({
      defaultOptions: { queries: { retryDelay: 0 } },
    }),
  }: {
    readonly at?: string;
    readonly client?: QueryClient;
    readonly isStrict?: boolean;
    readonly toasts?: boolean;
  } = {}
) => {
  const root = createRootRoute({
    component: Root,
    validateSearch: Schema.toStandardSchemaV1(SettingsSearch),
  });

  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [at] }),
    pathParamsAllowedCharacters: ["@"],
    routeTree: root.addChildren(
      Object.entries(routes).map(([path, component]) =>
        createRoute({ component, getParentRoute: () => root, path })
      )
    ),
    scrollRestoration: true,
  });

  // WARNING: every test shares one store of toasts; one left over covers the next page and takes its clicks.
  onTestFinished(async () => {
    toast.dismiss();
    await expect
      .poll(() => document.querySelector("[data-slot=toast]"), {
        timeout: TOAST_EXIT_WAIT_MS,
      })
      .toBeNull();
  });

  // WARNING: a collection outlives its page and keeps reading; unstopped, its reads land in the next test's API stub.
  onTestFinished(async () => {
    await cleanup();
    await client.cancelQueries();
    client.clear();
    localStorage.clear();

    const cookies = await cookieStore.getAll();
    await Promise.all(
      cookies.map(async ({ name = "" }) => {
        await cookieStore.delete(name);
      })
    );
  });

  await render(
    <QueryClientProvider client={client}>
      <PreferencesProvider>
        <RouterProvider router={router} />
        {toasts ? <AppToaster /> : null}
      </PreferencesProvider>
    </QueryClientProvider>,
    { wrapper: isStrict ? StrictMode : Fragment }
  );

  return router;
};
