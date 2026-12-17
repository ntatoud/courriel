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

export const lastReceivedOf = ({ messages }: Conversation) =>
  pipe(
    messages,
    Arr.findLast(({ received }) => received),
    Option.getOrUndefined
  );
