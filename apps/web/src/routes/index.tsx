import { createFileRoute } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";

import { pageTitle } from "#/modules/app/page-title.ts";
import { MailPage } from "#/modules/mail/mail-page.tsx";
import { PageSearch } from "#/modules/mail/page-search.ts";

const Page = () => {
  const { page = 1 } = Route.useSearch();

  return <MailPage page={page} />;
};

export const Route = createFileRoute("/")({
  validateSearch: PageSearch,
  component: Page,
  head: () => ({ meta: [{ title: pageTitle(m.mail_title()) }] }),
});
