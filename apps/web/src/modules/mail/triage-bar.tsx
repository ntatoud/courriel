import {
  RiArchiveLine,
  RiDeleteBinLine,
  RiInboxLine,
  RiMailOpenLine,
  RiMailUnreadLine,
  RiMoreLine,
  RiStarFill,
  RiStarLine,
} from "@remixicon/react";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@courriel/ui/menu";

import { ActButton } from "#/modules/mail/act-button.tsx";
import { LabelItems } from "#/modules/mail/label-items.tsx";
import { isApart } from "#/modules/mail/mail-act.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";

/** What can be done to `conversations`, the opposite of what they already are. */
export const TriageBar = ({
  conversations,
}: {
  readonly conversations: readonly Pick<
    ConversationSummary,
    "folders" | "id" | "starred" | "unread"
  >[];
}) => {
  const { act, folder, isOffline } = useTriage();

  const isFiled =
    isApart(folder) ||
    !conversations.some(({ folders }) => folders.includes("inbox"));

  const isUnread = conversations.some(({ unread }) => unread);
  const isStarred = conversations.every(({ starred }) => starred);

  return (
    <div className="flex items-center">
      {isFiled ? (
        <ActButton
          act={{ _tag: "Move", to: "inbox" }}
          icon={<RiInboxLine aria-hidden />}
          label={folder === "spam" ? m.mail_not_spam() : m.mail_to_inbox()}
          targets={conversations}
        />
      ) : (
        <ActButton
          act={{ _tag: "Archive" }}
          icon={<RiArchiveLine aria-hidden />}
          label={m.mail_archive()}
          targets={conversations}
        />
      )}
      {isApart(folder) ? (
        <ActButton
          act={{ _tag: "Delete" }}
          icon={<RiDeleteBinLine aria-hidden />}
          label={m.mail_delete()}
          targets={conversations}
        />
      ) : (
        <ActButton
          act={{ _tag: "Trash" }}
          icon={<RiDeleteBinLine aria-hidden />}
          label={m.mail_trash()}
          targets={conversations}
        />
      )}
      <ActButton
        act={{ _tag: "MarkRead", read: isUnread }}
        icon={
          isUnread ? (
            <RiMailOpenLine aria-hidden />
          ) : (
            <RiMailUnreadLine aria-hidden />
          )
        }
        label={isUnread ? m.mail_mark_read() : m.mail_mark_unread()}
        targets={conversations}
      />
      <ActButton
        act={{ _tag: "Star", starred: !isStarred }}
        icon={
          isStarred ? (
            <RiStarFill aria-hidden className="text-warning" />
          ) : (
            <RiStarLine aria-hidden />
          )
        }
        label={isStarred ? m.mail_unstar() : m.mail_star()}
        targets={conversations}
      />
      <Menu>
        <MenuTrigger
          render={
            <Button
              aria-label={m.mail_more_actions()}
              disabled={isOffline}
              focusableWhenDisabled
              size="icon"
              variant="ghost"
            />
          }
        >
          <RiMoreLine aria-hidden />
        </MenuTrigger>
        <MenuContent>
          <LabelItems targets={conversations} />
          {folder === "spam" ? null : (
            <MenuItem
              onSelect={async () => {
                await act({ _tag: "Spam" }, conversations);
              }}
            >
              {m.mail_spam()}
            </MenuItem>
          )}
        </MenuContent>
      </Menu>
    </div>
  );
};
