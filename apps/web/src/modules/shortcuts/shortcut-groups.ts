import type { AppHotkeyId } from "@tanstack/react-hotkeys";

import { m } from "@courriel/i18n/messages";

import { folderName } from "#/modules/mail/folder-look.tsx";
import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

/** The shortcuts as the User reads them, in order. */
export const SHORTCUT_GROUPS = [
  {
    ids: [
      "mail.next",
      "mail.previous",
      "mail.back",
      "mail.search",
      "mail.go-to-inbox",
      "mail.go-to-starred",
      "mail.go-to-sent",
      "mail.go-to-drafts",
      "mail.go-to-all",
      "mail.sidebar",
      "mail.help",
    ],
    name: m.mail_shortcuts_move,
  },
  {
    ids: [
      "mail.archive",
      "mail.trash",
      "mail.to-inbox",
      "mail.spam",
      "mail.star",
      "mail.mark-read",
      "mail.mark-unread",
      "mail.select",
      "mail.undo",
    ],
    name: m.mail_shortcuts_sort,
  },
  {
    ids: [
      "compose.new",
      "compose.reply",
      "compose.reply-all",
      "compose.forward",
      "compose.send",
    ],
    name: m.mail_shortcuts_write,
  },
] as const satisfies readonly {
  readonly ids: readonly AppHotkeyId[];
  readonly name: () => string;
}[];

type ListedId = (typeof SHORTCUT_GROUPS)[number]["ids"][number];

const goTo = (folder: string) => () =>
  m.mail_go_to({ name: folderName(folder) });

const NAMES: Readonly<Record<ListedId, () => string>> = {
  "compose.forward": m.compose_forward,
  "compose.new": m.compose_new,
  "compose.reply": m.compose_reply,
  "compose.reply-all": m.compose_reply_all,
  "compose.send": m.compose_send,
  "mail.archive": m.mail_archive,
  "mail.back": m.mail_back,
  "mail.go-to-all": goTo("all"),
  "mail.go-to-drafts": goTo("drafts"),
  "mail.go-to-inbox": goTo("inbox"),
  "mail.go-to-sent": goTo("sent"),
  "mail.go-to-starred": goTo("starred"),
  "mail.help": m.mail_shortcuts,
  "mail.mark-read": m.mail_mark_read,
  "mail.mark-unread": m.mail_mark_unread,
  "mail.next": m.mail_next,
  "mail.previous": m.mail_previous,
  "mail.search": m.mail_search_go,
  "mail.select": m.mail_select_open,
  "mail.sidebar": m.mail_sidebar_toggle,
  "mail.spam": m.mail_spam,
  "mail.star": m.mail_star,
  "mail.to-inbox": m.mail_to_inbox,
  "mail.trash": m.mail_trash,
  "mail.undo": m.mail_undo_last,
};

export const shortcutName = (id: AppHotkeyId) => NAMES[id]();

export const isShortcutId = (id: string): id is AppHotkeyId =>
  Object.hasOwn(appHotkeys, id);

export const shortcutGroup = (id: AppHotkeyId) =>
  SHORTCUT_GROUPS.find(({ ids }) =>
    ids.some((listed) => listed === id)
  )?.name();
