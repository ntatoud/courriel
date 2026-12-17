import { createFileRoute, Outlet, useParams } from "@tanstack/react-router";

import { pageTitle } from "#/modules/app/page-title.ts";
import { folderName } from "#/modules/mail/folder-look.tsx";
import { MailPage } from "#/modules/mail/mail-page.tsx";

const Page = () => {
  const { folder } = Route.useParams();
  const { conversation } = useParams({ strict: false });

  return (
    <MailPage folder={folder} isReading={conversation !== undefined}>
      <Outlet />
    </MailPage>
  );
};

export const Route = createFileRoute("/mail/$folder")({
  component: Page,
  head: ({ params }) => ({
    meta: [{ title: pageTitle(folderName(params.folder)) }],
  }),
});
