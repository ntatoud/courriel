import { createFileRoute } from "@tanstack/react-router";

import { webAppManifest } from "#/modules/pwa/web-app-manifest.ts";

export const Route = createFileRoute("/manifest.webmanifest")({
  server: {
    handlers: {
      GET: ({ request }) =>
        Response.json(webAppManifest(request), {
          headers: {
            "Cache-Control": "no-cache",
            "Content-Type": "application/manifest+json",
            Vary: "Accept-Language, Cookie, Sec-CH-Prefers-Color-Scheme",
          },
        }),
    },
  },
});
