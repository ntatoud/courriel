import { createFileRoute } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";

import { pageHead } from "#/modules/app/page-title.ts";
import { SubscriptionsPage } from "#/modules/subscriptions/subscriptions-page.tsx";

const Page = () => <SubscriptionsPage {...Route.useParams()} />;

export const Route = createFileRoute("/mail/u/$account/subscriptions")({
  component: Page,

  head: ({ match }) => pageHead(match.search, m.subscriptions_title()),
});
