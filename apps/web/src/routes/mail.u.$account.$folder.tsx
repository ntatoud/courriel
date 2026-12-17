import { createFileRoute, Outlet, useParams } from "@tanstack/react-router";
import { Schema } from "effect";

import { pageTitle } from "#/modules/app/page-title.ts";
import { folderName } from "#/modules/mail/folder-look.tsx";
import { MailPage } from "#/modules/mail/mail-page.tsx";
import { MailSearch } from "#/modules/mail/mail-search.ts";

const Page = () => {
  const { account, folder } = Route.useParams();
  const { conversation } = useParams({ strict: false });

  return (
    <MailPage
      account={account}
      folder={folder}
      openId={conversation ?? null}
      search={Route.useSearch()}
    >
      <Outlet />
    </MailPage>
  );
};

const searchOptions = {
  validateSearch: Schema.toStandardSchemaV1(MailSearch),
};

export const Route = createFileRoute("/mail/u/$account/$folder")({
  ...searchOptions,
  component: Page,

  head: ({ params }) => ({
    meta: [{ title: pageTitle(folderName(params.folder)) }],
  }),
});
