import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";

import { m } from "@courriel/i18n/messages";

import { ConnectPage } from "#/modules/accounts/connect-page.tsx";
import { pageHead } from "#/modules/app/page-title.ts";

const ConnectSearch = Schema.Struct({
  account: Schema.optionalKey(Schema.String),
});

const Page = () => {
  const { account = null } = Route.useSearch();

  return <ConnectPage account={account} />;
};

const searchOptions = {
  validateSearch: Schema.toStandardSchemaV1(ConnectSearch),
};

export const Route = createFileRoute("/connect")({
  ...searchOptions,
  component: Page,
  head: ({ match }) => pageHead(match.search, m.mail_connect_title()),
});
