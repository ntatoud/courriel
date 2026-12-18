import { useHotkeys } from "@tanstack/react-hotkeys";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef } from "react";

import { m } from "@courriel/i18n/messages";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { shortcutOf } from "#/modules/mail/act-shortcut.ts";
import { isApart } from "#/modules/mail/mail-act.ts";
import type { Act } from "#/modules/mail/mail-act.ts";
import { conversationsQuery } from "#/modules/mail/mail-queries.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";
import { useGrouped } from "#/modules/preferences/use-grouped.ts";
import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

const useConversations = () => {
  const { folder, query } = useTriage();

  const { data = [] } = useInfiniteQuery(
    conversationsQuery(useAccount(), folder, query, useGrouped())
  );

  return data;
};

const useActShortcuts = (openId: string | null) => {
  const { act, folder, isOffline, selected } = useTriage();
  const conversations = useConversations();

  const targets = conversations.filter(({ id }) =>
    selected.size > 0 ? selected.has(id) : id === openId
  );

  const isStarred = targets.every(({ starred }) => starred);

  const offered: readonly Act[] = [
    { _tag: isApart(folder) ? "Delete" : "Trash" },
    { _tag: "Archive" },
    { _tag: "Move", to: "inbox" },
    { _tag: "Spam" },
    { _tag: "Star", starred: !isStarred },
    { _tag: "MarkRead", read: true },
    { _tag: "MarkRead", read: false },
  ];

  useHotkeys(
    offered.flatMap((asked) => {
      const id = shortcutOf(asked);

      return id === null
        ? []
        : [
            {
              callback: () => {
                void act(asked, targets);
              },
              hotkey: appHotkeys[id],
              options:
                asked._tag === "Delete"
                  ? { meta: { name: m.mail_delete() } }
                  : {},
            },
          ];
    }),
    { enabled: targets.length > 0 && !isOffline, requireReset: true }
  );
};

const stepFrom = (
  ids: readonly string[],
  openId: string | null,
  by: -1 | 1
) => {
  if (openId === null) {
    return ids[0];
  }

  const at = ids.indexOf(openId);

  return at === -1 ? undefined : ids[Math.max(at + by, 0)];
};

const useMoveShortcuts = (openId: string | null) => {
  const account = useAccount();
  const { folder, select, selected, undoLast } = useTriage();
  const navigate = useNavigate();
  const conversations = useConversations();

  const isDrawing = useRef(false);

  const open = async (conversation: string) => {
    isDrawing.current = true;
    await navigate({
      params: { account, conversation, folder },
      replace: openId !== null,
      resetScroll: false,
      search: true,
      to: "/mail/u/$account/$folder/$conversation",
    });
    requestAnimationFrame(() => {
      setTimeout(() => {
        isDrawing.current = false;
      }, 0);
    });
  };

  const step = (by: -1 | 1) => (event: KeyboardEvent) => {
    const conversation = stepFrom(
      conversations.map(({ id }) => id),
      openId,
      by
    );

    const isHeldTooFast = event.repeat && isDrawing.current;

    if (
      !isHeldTooFast &&
      conversation !== undefined &&
      conversation !== openId
    ) {
      void open(conversation);
    }
  };

  useHotkeys([
    { callback: step(1), hotkey: appHotkeys["mail.next"] },
    { callback: step(-1), hotkey: appHotkeys["mail.previous"] },
    {
      callback: () => {
        void navigate({
          params: { account, folder },
          search: true,
          to: "/mail/u/$account/$folder",
        });
      },
      hotkey: appHotkeys["mail.back"],
      options: { enabled: openId !== null },
    },
    {
      callback: () => {
        select(
          openId === null || selected.has(openId)
            ? [...selected].filter((id) => id !== openId)
            : [...selected, openId]
        );
      },
      hotkey: appHotkeys["mail.select"],
      options: { enabled: openId !== null },
    },
    {
      callback: () => {
        select([]);
      },
      hotkey: "Escape",
      options: {
        enabled: selected.size > 0,
        meta: { group: m.mail_shortcuts_sort(), name: m.mail_select_none() },
      },
    },
    { callback: undoLast, hotkey: appHotkeys["mail.undo"] },
  ]);
};

/** The keys of the mail, which act on the selection, else on the open conversation. */
export const MailShortcuts = ({
  openId,
}: {
  readonly openId: string | null;
}) => {
  useActShortcuts(openId);
  useMoveShortcuts(openId);

  return null;
};
