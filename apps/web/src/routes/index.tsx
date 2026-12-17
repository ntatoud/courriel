import { createFileRoute, redirect } from "@tanstack/react-router";

import { keepSettings } from "#/modules/settings/settings-place.ts";

export const Route = createFileRoute("/")({
  beforeLoad: ({ search }) => {
    redirect({
      params: { folder: "inbox" },
      replace: true,
      search: keepSettings(search),
      throw: true,
      to: "/mail/$folder",
    });
  },
});
