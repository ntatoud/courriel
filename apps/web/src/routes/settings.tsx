import { createFileRoute } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";

import { AppLayout } from "#/modules/app/app-layout.tsx";
import { pageTitle } from "#/modules/app/page-title.ts";
import { SettingsPage } from "#/modules/settings/settings-page.tsx";

const Page = () => (
  <AppLayout width="wide">
    <SettingsPage />
  </AppLayout>
);

export const Route = createFileRoute("/settings")({
  component: Page,
  head: () => ({ meta: [{ title: pageTitle(m.settings_title()) }] }),
});
