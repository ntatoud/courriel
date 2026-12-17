import {
  RiArchiveLine,
  RiDeleteBinLine,
  RiInboxLine,
  RiMailOpenLine,
  RiMailUnreadLine,
  RiStarFill,
  RiStarLine,
} from "@remixicon/react";
import type { ReactElement } from "react";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";

import { isApart } from "#/modules/mail/mail-act.ts";
import type { Act } from "#/modules/mail/mail-act.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";

export type Triaged = Pick<
  ConversationSummary,
  "folders" | "id" | "senders" | "starred" | "unread"
>;

interface TriageAct {
  readonly act: Act;
  readonly icon: ReactElement;
  readonly label: string;
}

/** What can be done to `conversations`, the opposite of what they already are. */
export const useTriageActs = (conversations: readonly Triaged[]) => {
  const { folder } = useTriage();

  const isFiled =
    isApart(folder) ||
    !conversations.some(({ folders }) => folders.includes("inbox"));

  const isUnread = conversations.some(({ unread }) => unread);
  const isStarred = conversations.every(({ starred }) => starred);

  const acts: readonly TriageAct[] = [
    isFiled
      ? {
          act: { _tag: "Move", to: "inbox" },
          icon: <RiInboxLine aria-hidden />,
          label: folder === "spam" ? m.mail_not_spam() : m.mail_to_inbox(),
        }
      : {
          act: { _tag: "Archive" },
          icon: <RiArchiveLine aria-hidden />,
          label: m.mail_archive(),
        },
    {
      act: { _tag: isApart(folder) ? "Delete" : "Trash" },
      icon: <RiDeleteBinLine aria-hidden />,
      label: isApart(folder) ? m.mail_delete() : m.mail_trash(),
    },
    {
      act: { _tag: "MarkRead", read: isUnread },
      icon: isUnread ? (
        <RiMailOpenLine aria-hidden />
      ) : (
        <RiMailUnreadLine aria-hidden />
      ),
      label: isUnread ? m.mail_mark_read() : m.mail_mark_unread(),
    },
    {
      act: { _tag: "Star", starred: !isStarred },
      icon: isStarred ? (
        <RiStarFill aria-hidden className="text-warning" />
      ) : (
        <RiStarLine aria-hidden />
      ),
      label: isStarred ? m.mail_unstar() : m.mail_star(),
    },
  ];

  return acts;
};
