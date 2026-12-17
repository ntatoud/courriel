import { createFileRoute, redirect } from "@tanstack/react-router";

import { placeOf } from "#/modules/settings/settings-place.ts";

export const Route = createFileRoute("/settings")({
  beforeLoad: ({ location }) => {
    redirect({
      params: { folder: "inbox" },
      replace: true,
      search: { settings: placeOf(location.hash) },
      throw: true,
      to: "/mail/$folder",
    });
  },
});
