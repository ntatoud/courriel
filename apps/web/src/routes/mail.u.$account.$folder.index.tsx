import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "#/modules/app/page-title.ts";
import { folderName } from "#/modules/mail/folder-look.tsx";
import { NothingOpen } from "#/modules/mail/nothing-open.tsx";

export const Route = createFileRoute("/mail/u/$account/$folder/")({
  component: NothingOpen,
  head: ({ match, params }) =>
    pageHead(match.search, folderName(params.folder)),
});
