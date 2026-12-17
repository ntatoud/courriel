import { useHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import type { UseHotkeyDefinition } from "@tanstack/react-hotkeys";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { useCompose } from "#/modules/compose/compose-context.ts";
import { blankDraft } from "#/modules/compose/draft.ts";
import { shortcutOf } from "#/modules/mail/act-shortcut.ts";
import { isApart } from "#/modules/mail/mail-act.ts";
import type { Act } from "#/modules/mail/mail-act.ts";
import { conversationsQuery } from "#/modules/mail/mail-queries.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";
import { useGrouped } from "#/modules/preferences/use-grouped.ts";
import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

const GO_TO = ["inbox", "starred", "sent", "drafts", "all"] as const;

const useActShortcuts = (openId: string | null) => {
  const account = useAccount();
  const { act, folder, isOffline, query, selected } = useTriage();

  const { data: conversations = [] } = useInfiniteQuery(
    conversationsQuery(account, folder, query, useGrouped())
  );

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

const useMoveShortcuts = (openId: string | null) => {
  const account = useAccount();
  const { folder, query, select, selected, undoLast } = useTriage();
  const navigate = useNavigate();

  const { data: conversations = [] } = useInfiniteQuery(
    conversationsQuery(account, folder, query, useGrouped())
  );

  const at = conversations.findIndex(({ id }) => id === openId);

  const open = (conversation: string | undefined) => {
    if (conversation !== undefined) {
      void navigate({
        params: { account, conversation, folder },
        replace: openId !== null,
        search: true,
        to: "/mail/u/$account/$folder/$conversation",
      });
    }
  };

  const step = (by: -1 | 1) => () => {
    open(conversations[Math.max(at + by, 0)]?.id);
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
    ...GO_TO.map(
      (to) =>
        ({
          callback: () => {
            void navigate({
              params: { account, folder: to },
              to: "/mail/u/$account/$folder",
            });
          },
          hotkey: appHotkeys[`mail.go-to-${to}`],
        }) satisfies UseHotkeyDefinition
    ),
  ]);
};

/** The keys of the mail, which act on the selection, else on the open conversation. */
export const MailShortcuts = ({
  openId,
}: {
  readonly openId: string | null;
}) => {
  const account = useAccount();
  const { write } = useCompose();
  useActShortcuts(openId);
  useMoveShortcuts(openId);

  useHotkey(appHotkeys["compose.new"], () => {
    write(blankDraft(account));
  });

  return null;
};
