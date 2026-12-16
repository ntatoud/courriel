import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";

/** The unread conversations with a message since `since`, the newest first; a conversation the User moves about keeps its date. */
export const newMailIn = (
  conversations: readonly ConversationSummary[],
  since: Date
) =>
  conversations.filter(
    ({ date, unread }) => unread && date !== null && date > since
  );
