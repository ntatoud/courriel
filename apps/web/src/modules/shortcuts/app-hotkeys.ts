import { defineAppHotkeys } from "@tanstack/react-hotkeys";

// WARNING: what the User changed is saved by id on their device: an id renamed loses it.
export const appHotkeys = defineAppHotkeys({
  "compose.forward": { hotkey: "F" },
  "compose.new": { hotkey: "C" },
  "compose.reply": { hotkey: "R" },
  "compose.reply-all": { hotkey: "A" },
  "compose.send": { hotkey: "Mod+Enter" },
  "mail.archive": { hotkey: "E" },
  "mail.back": { hotkey: "U" },
  "mail.go-to-all": { hotkey: ["G", "A"] },
  "mail.go-to-drafts": { hotkey: ["G", "D"] },
  "mail.go-to-inbox": { hotkey: ["G", "I"] },
  "mail.go-to-sent": { hotkey: ["G", "T"] },
  "mail.go-to-starred": { hotkey: ["G", "S"] },
  "mail.help": { hotkey: "?" },
  "mail.mark-read": { hotkey: "Shift+I" },
  "mail.mark-unread": { hotkey: "Shift+U" },
  "mail.next": { hotkey: "J" },
  "mail.previous": { hotkey: "K" },
  "mail.search": { hotkey: "/" },
  "mail.select": { hotkey: "X" },
  "mail.sidebar": { hotkey: "Mod+B" },
  "mail.spam": { hotkey: "!" },
  "mail.star": { hotkey: "S" },
  "mail.to-inbox": { hotkey: "Shift+E" },
  "mail.trash": { hotkey: "#" },
  "mail.undo": { hotkey: "Z" },
});

declare module "@tanstack/react-hotkeys" {
  interface Register {
    appHotkeys: typeof appHotkeys;
  }
}
