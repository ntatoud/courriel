import { once } from "node:events";

import type { ConversationChange } from "@courriel/contracts/mail/conversation-change";

const PATIENCE_MS = 50_000;

const SAFE_WITHOUT_ASKING = ["File", "MarkRead", "Restore", "Star"] as const;

type Action = (typeof ConversationChange.Type)["action"]["_tag"];

type SafeAction = (typeof SAFE_WITHOUT_ASKING)[number];

type UnsafeAction = Exclude<Action, SafeAction>;

export const isUnsafe = (action: Action): action is UnsafeAction =>
  !SAFE_WITHOUT_ASKING.some((safe) => safe === action);

/** What an agent wants to delete, as the User is asked about it. Its subjects and its label are not to be trusted. */
export type Deletion =
  | {
      readonly account: string;
      readonly action: "DeleteLabel";
      readonly label: string;
    }
  | {
      readonly account: string;
      readonly action: UnsafeAction;
      readonly count: number;
      readonly subjects: readonly string[];
    };

type Answer = "approved" | "refused" | "unanswered";

/** Asks the User, and stops asking once `signal` aborts. */
export type AskUser = (
  deletion: Deletion,
  signal: AbortSignal
) => Promise<Answer>;

/** Asks with `ask` for as long as an agent waits, which `signal` tells. An answer that comes too late is none. */
export const askInTime = async (
  ask: AskUser,
  deletion: Deletion,
  signal: AbortSignal
) => {
  signal.throwIfAborted();

  const patience = new AbortController();
  const closing = AbortSignal.any([signal, patience.signal]);

  const timer = setTimeout(() => {
    patience.abort();
  }, PATIENCE_MS);

  const none = async () => {
    await once(closing, "abort");

    return "unanswered" as const;
  };

  try {
    const answer = await Promise.race([ask(deletion, closing), none()]);

    return closing.aborted ? "unanswered" : answer;
  } finally {
    clearTimeout(timer);
  }
};

/** Runs one task after the other. One whose `signal` aborts is dropped, or leaves its turn to the next. */
export const inTurn = () => {
  let last: Promise<unknown> = Promise.resolve();

  return async <Result>(signal: AbortSignal, run: () => Promise<Result>) => {
    const drop = async () => {
      await once(signal, "abort");

      throw signal.reason;
    };

    const turn = last.then(async () => {
      signal.throwIfAborted();

      const result = await Promise.race([run(), drop()]);
      signal.throwIfAborted();

      return result;
    });

    last = turn.catch(() => null);

    return await turn;
  };
};
