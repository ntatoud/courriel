import { createFileRoute } from "@tanstack/react-router";

import { ROBOTS_TXT } from "#/modules/crawlers/robots.ts";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () =>
        new Response(ROBOTS_TXT, {
          headers: {
            "Cache-Control": "public, max-age=86400",
            "Content-Type": "text/plain; charset=utf-8",
          },
        }),
    },
  },
});
