import { createFileRoute } from "@tanstack/react-router";

import { pageTitle } from "#/modules/app/page-title.ts";
import { ConversationPage } from "#/modules/mail/conversation-page.tsx";
import { folderName } from "#/modules/mail/folder-look.tsx";

const Page = () => {
  const { conversation, folder } = Route.useParams();

  return <ConversationPage folder={folder} id={conversation} />;
};

export const Route = createFileRoute("/mail/u/$account/$folder/$conversation")({
  component: Page,
  head: ({ params }) => ({
    meta: [{ title: pageTitle(folderName(params.folder)) }],
  }),
});
