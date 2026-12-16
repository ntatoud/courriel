import { createFileRoute } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";

import { pageTitle } from "#/modules/app/page-title.ts";
import { MessagePage } from "#/modules/mail/message-page.tsx";
import { PageSearch } from "#/modules/mail/page-search.ts";

const Page = () => {
  const { uid } = Route.useParams();
  const { page = 1 } = Route.useSearch();

  return <MessagePage page={page} uid={Number(uid)} />;
};

export const Route = createFileRoute("/messages/$uid")({
  validateSearch: PageSearch,
  component: Page,
  head: () => ({ meta: [{ title: pageTitle(m.mail_message_title()) }] }),
});
