import type { Folder } from "@courriel/contracts/mail/folder";
import { m } from "@courriel/i18n/messages";

const UNCOUNTED = new Set(["all", "important", "sent", "starred", "trash"]);

/** What is left to do in a folder: its unread conversations, or every draft. */
export const folderCount = ({ id, total, unread }: Folder) => {
  if (id === "drafts") {
    return {
      count: total,
      isUnread: false,
      said: m.mail_total_count({ count: total }),
    };
  }

  const count = UNCOUNTED.has(id) ? 0 : unread;

  return {
    count,
    isUnread: count > 0,
    said: m.mail_unread_count({ count }),
  };
};
