import { Array as Arr, Option, pipe } from "effect";

import type { Conversation } from "@courriel/contracts/mail/conversation";

/** The message an answer to the conversation answers: the last one that is not a draft. */
export const lastSentOf = ({ messages }: Conversation) =>
  pipe(
    messages,
    Arr.findLast(({ draft }) => !draft),
    Option.getOrUndefined
  );

export const lastToLeave = ({ messages }: Conversation) =>
  pipe(
    messages,
    Arr.findLast(({ unsubscribe }) => unsubscribe !== null),
    Option.getOrUndefined
  );

/** The last message `account` received: the one Gmail marks for an unread conversation. */
export const lastReceivedOf = ({ messages }: Conversation, account: string) =>
  pipe(
    messages,
    Arr.findLast(
      ({ draft, from }) =>
        !draft && from?.address.toLowerCase() !== account.toLowerCase()
    ),
    Option.getOrUndefined
  );
