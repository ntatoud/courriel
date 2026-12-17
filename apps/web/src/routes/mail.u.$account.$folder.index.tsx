import { createFileRoute } from "@tanstack/react-router";

import { pageTitle } from "#/modules/app/page-title.ts";
import { folderName } from "#/modules/mail/folder-look.tsx";
import { NothingOpen } from "#/modules/mail/nothing-open.tsx";

export const Route = createFileRoute("/mail/u/$account/$folder/")({
  component: NothingOpen,
  head: ({ params }) => ({
    meta: [{ title: pageTitle(folderName(params.folder)) }],
  }),
});
