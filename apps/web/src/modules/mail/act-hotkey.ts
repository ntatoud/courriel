import type { Hotkey } from "@tanstack/react-hotkeys";
import { Match } from "effect";

import type { Act } from "#/modules/mail/mail-act.ts";

/** The key Gmail itself gives the action, so the hands of its users already know it. */
export const hotkeyOf = (act: Act) =>
  Match.valueTags(act, {
    Archive: () => "E" as const,
    Delete: () => "#" as const,
    Label: () => null,
    MarkRead: ({ read }) => (read ? "Shift+I" : "Shift+U"),
    Move: ({ to }) => (to === "inbox" ? "Shift+E" : null),
    Spam: () => "!" as const,
    Star: () => "S" as const,
    Trash: () => "#" as const,
  }) satisfies Hotkey | null;
