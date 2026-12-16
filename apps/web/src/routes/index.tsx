import { createFileRoute } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";

import { pageTitle } from "#/modules/app/page-title.ts";
import { HomePage } from "#/modules/home/home-page.tsx";

export const Route = createFileRoute("/")({
  component: HomePage,
  head: () => ({ meta: [{ title: pageTitle(m.home_title()) }] }),
});
