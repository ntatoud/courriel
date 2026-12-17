import { createFileRoute } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";

import { pageTitle } from "#/modules/app/page-title.ts";
import { SettingsPage } from "#/modules/settings/settings-page.tsx";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
  head: () => ({ meta: [{ title: pageTitle(m.settings_title()) }] }),
});
