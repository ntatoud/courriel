import { Array as Arr, Option, pipe } from "effect";

import type { Conversation } from "@courriel/contracts/mail/conversation";
import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";

const lastOf =
  (isWanted: (message: ConversationMessage) => boolean) =>
  ({ messages }: Conversation) =>
    pipe(messages, Arr.findLast(isWanted), Option.getOrUndefined);

/** The message an answer to the conversation answers: the last one that is not a draft. */
export const lastSentOf = lastOf(({ draft }) => !draft);

export const lastToLeave = lastOf(({ unsubscribe }) => unsubscribe !== null);

export const lastReceivedOf = lastOf(({ received }) => received);
