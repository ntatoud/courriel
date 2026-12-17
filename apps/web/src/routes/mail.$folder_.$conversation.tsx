import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";

import { LastMailbox } from "#/modules/accounts/last-mailbox.tsx";
import { pageHead } from "#/modules/app/page-title.ts";
import { folderName } from "#/modules/mail/folder-look.tsx";
import { MailSearch } from "#/modules/mail/mail-search.ts";

const Page = () => (
  <LastMailbox {...Route.useParams()} search={Route.useSearch()} />
);

const searchOptions = {
  validateSearch: Schema.toStandardSchemaV1(MailSearch),
};

export const Route = createFileRoute("/mail/$folder_/$conversation")({
  ...searchOptions,
  component: Page,

  head: ({ match, params }) =>
    pageHead(match.search, folderName(params.folder)),
});
