import { useHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import type { UseHotkeyDefinition } from "@tanstack/react-hotkeys";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";

import { useCompose } from "#/modules/compose/compose-context.ts";
import { blankDraft } from "#/modules/compose/draft.ts";
import { hotkeyOf } from "#/modules/mail/act-hotkey.ts";
import { folderName } from "#/modules/mail/folder-look.tsx";
import { isApart } from "#/modules/mail/mail-act.ts";
import type { Act } from "#/modules/mail/mail-act.ts";
import { conversationsQuery } from "#/modules/mail/mail-queries.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";

const GO_TO = [
  { folder: "inbox", key: "I" },
  { folder: "starred", key: "S" },
  { folder: "sent", key: "T" },
  { folder: "drafts", key: "D" },
  { folder: "all", key: "A" },
] as const;

const useActShortcuts = (openId: string | null) => {
  const { act, folder, isOffline, query, selected } = useTriage();

  const { data: conversations = [] } = useInfiniteQuery(
    conversationsQuery(folder, query)
  );

  const targets = conversations.filter(({ id }) =>
    selected.size > 0 ? selected.has(id) : id === openId
  );

  const isStarred = targets.every(({ starred }) => starred);

  const offered: readonly {
    readonly asked: Act;
    readonly name: string;
  }[] = [
    isApart(folder)
      ? { asked: { _tag: "Delete" }, name: m.mail_delete() }
      : { asked: { _tag: "Trash" }, name: m.mail_trash() },
    { asked: { _tag: "Archive" }, name: m.mail_archive() },
    { asked: { _tag: "Move", to: "inbox" }, name: m.mail_to_inbox() },
    { asked: { _tag: "Spam" }, name: m.mail_spam() },
    { asked: { _tag: "Star", starred: !isStarred }, name: m.mail_star() },
    { asked: { _tag: "MarkRead", read: true }, name: m.mail_mark_read() },
    { asked: { _tag: "MarkRead", read: false }, name: m.mail_mark_unread() },
  ];

  useHotkeys(
    offered.flatMap(({ asked, name }) => {
      const hotkey = hotkeyOf(asked);

      return hotkey === null
        ? []
        : [
            {
              callback: () => {
                void act(asked, targets);
              },
              hotkey,
              options: { meta: { group: m.mail_shortcuts_sort(), name } },
            },
          ];
    }),
    { enabled: targets.length > 0 && !isOffline, requireReset: true }
  );
};

const useMoveShortcuts = (openId: string | null) => {
  const { folder, query, select, selected, undoLast } = useTriage();
  const navigate = useNavigate();

  const { data: conversations = [] } = useInfiniteQuery(
    conversationsQuery(folder, query)
  );

  const at = conversations.findIndex(({ id }) => id === openId);

  const open = (conversation: string | undefined) => {
    if (conversation !== undefined) {
      void navigate({
        params: { conversation, folder },
        replace: openId !== null,
        search: true,
        to: "/mail/$folder/$conversation",
      });
    }
  };

  const step = (
    hotkey: "ArrowDown" | "ArrowUp" | "J" | "K",
    by: -1 | 1,
    name: string
  ) =>
    ({
      callback: () => {
        open(conversations[Math.max(at + by, 0)]?.id);
      },
      hotkey,
      options: { meta: { group: m.mail_shortcuts_move(), name } },
    }) satisfies UseHotkeyDefinition;

  useHotkeys([
    step("J", 1, m.mail_next()),
    step("K", -1, m.mail_previous()),
    {
      callback: () => {
        void navigate({
          params: { folder },
          search: true,
          to: "/mail/$folder",
        });
      },
      hotkey: "U",
      options: {
        enabled: openId !== null,
        meta: { group: m.mail_shortcuts_move(), name: m.mail_back() },
      },
    },
    {
      callback: () => {
        select(
          openId === null || selected.has(openId)
            ? [...selected].filter((id) => id !== openId)
            : [...selected, openId]
        );
      },
      hotkey: "X",
      options: {
        enabled: openId !== null,
        meta: { group: m.mail_shortcuts_sort(), name: m.mail_select_open() },
      },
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
    {
      callback: undoLast,
      hotkey: "Z",
      options: {
        meta: { group: m.mail_shortcuts_sort(), name: m.mail_undo_last() },
      },
    },
    ...GO_TO.map(
      ({ folder: to, key }) =>
        ({
          callback: () => {
            void navigate({ params: { folder: to }, to: "/mail/$folder" });
          },
          hotkey: ["G", key],
          options: {
            meta: {
              group: m.mail_shortcuts_move(),
              name: m.mail_go_to({ name: folderName(to) }),
            },
          },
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
  const { write } = useCompose();
  useActShortcuts(openId);
  useMoveShortcuts(openId);

  useHotkey(
    "C",
    () => {
      write(blankDraft());
    },
    { meta: { group: m.mail_shortcuts_write(), name: m.compose_new() } }
  );

  return null;
};
