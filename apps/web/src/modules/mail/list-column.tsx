import { m } from "@courriel/i18n/messages";
import { ResizeHandle } from "@courriel/ui/resize-handle";

import { ComposeButton } from "#/modules/compose/compose-button.tsx";
import { ConversationList } from "#/modules/mail/conversation-list.tsx";
import { FoldersButton } from "#/modules/mail/folders-button.tsx";
import type { MailSearch } from "#/modules/mail/mail-search.ts";
import { OfflineBanner } from "#/modules/offline/offline-banner.tsx";
import { usePanelWidth } from "#/modules/preferences/panel-width.ts";

export const ListColumn = ({
  folder,
  isReading,
  search,
}: {
  readonly folder: string;
  /** A conversation is open: a phone shows it in place of the list. */
  readonly isReading: boolean;
  readonly search: typeof MailSearch.Type;
}) => {
  const listSize = usePanelWidth("list");

  return (
    <section
      className={`md:w-list relative w-full shrink-0 flex-col border-r max-md:min-w-0 md:flex md:max-w-2/5 ${isReading ? "hidden" : "flex"}`}
    >
      <OfflineBanner />
      <ConversationList
        folder={folder}
        search={search}
        menu={<FoldersButton />}
      />
      <ComposeButton className="bottom-safe-4 absolute right-4 z-20 h-12 rounded-full px-5 shadow-lg lg:hidden" />
      <ResizeHandle
        {...listSize}
        className="max-md:hidden"
        label={m.mail_list_resize()}
      />
    </section>
  );
};
