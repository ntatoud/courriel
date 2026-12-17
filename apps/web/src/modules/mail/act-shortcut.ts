import type { AppHotkeyId } from "@tanstack/react-hotkeys";
import { Match } from "effect";

import type { Act } from "#/modules/mail/mail-act.ts";

/** The shortcut that does the same as the action: Trash and Delete for good are one to the User, as in Gmail. */
export const shortcutOf = (act: Act) =>
  Match.valueTags(act, {
    Archive: () => "mail.archive" as const,
    Delete: () => "mail.trash" as const,
    Label: () => null,
    MarkRead: ({ read }) => (read ? "mail.mark-read" : "mail.mark-unread"),
    Move: ({ to }) => (to === "inbox" ? "mail.to-inbox" : null),
    Spam: () => "mail.spam" as const,
    Star: () => "mail.star" as const,
    Trash: () => "mail.trash" as const,
  }) satisfies AppHotkeyId | null;
