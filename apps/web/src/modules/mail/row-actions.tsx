import {
  RiArchiveLine,
  RiDeleteBinLine,
  RiMailOpenLine,
  RiMailUnreadLine,
} from "@remixicon/react";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";

import { ActButton } from "#/modules/mail/act-button.tsx";
import { isApart } from "#/modules/mail/mail-act.ts";

export const RowActions = ({
  conversation,
  folder,
}: {
  readonly conversation: ConversationSummary;
  readonly folder: string;
}) => {
  const { folders, unread } = conversation;
  const targets = [conversation];

  return (
    <div className="bg-row-hover group-has-data-[status=active]/row:bg-row-selected absolute top-1 right-2 hidden pointer-fine:group-hover/row:flex">
      {!isApart(folder) && folders.includes("inbox") ? (
        <ActButton
          act={{ _tag: "Archive" }}
          icon={<RiArchiveLine aria-hidden />}
          label={m.mail_archive()}
          size="icon-sm"
          targets={targets}
        />
      ) : null}
      {isApart(folder) ? null : (
        <ActButton
          act={{ _tag: "Trash" }}
          icon={<RiDeleteBinLine aria-hidden />}
          label={m.mail_trash()}
          size="icon-sm"
          targets={targets}
        />
      )}
      <ActButton
        act={{ _tag: "MarkRead", read: unread }}
        icon={
          unread ? (
            <RiMailOpenLine aria-hidden />
          ) : (
            <RiMailUnreadLine aria-hidden />
          )
        }
        label={unread ? m.mail_mark_read() : m.mail_mark_unread()}
        size="icon-sm"
        targets={targets}
      />
    </div>
  );
};
