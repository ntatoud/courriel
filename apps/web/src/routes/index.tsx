import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    redirect({
      params: { folder: "inbox" },
      replace: true,
      throw: true,
      to: "/mail/$folder",
    });
  },
});
