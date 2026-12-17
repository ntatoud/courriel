import { once } from "node:events";

import type { ConversationChange } from "@courriel/contracts/mail/conversation-change";
import type { MailFilter } from "@courriel/contracts/mail/mail-filter";
import type { SubscriptionEnd } from "@courriel/contracts/mail/subscription-end";

import { inTime } from "#/agents/in-time.ts";

const HTTP_FORBIDDEN = 403;

const PATIENCE_MS = 50_000;

const SAFE_WITHOUT_ASKING = ["File", "MarkRead", "Restore", "Star"] as const;

type Action = (typeof ConversationChange.Type)["action"]["_tag"];

type SafeAction = (typeof SAFE_WITHOUT_ASKING)[number];

type UnsafeAction = Exclude<Action, SafeAction>;

export const isUnsafe = (action: Action): action is UnsafeAction =>
  !SAFE_WITHOUT_ASKING.some((safe) => safe === action);

/** What an agent wants to do, as the User is asked about it. Its subjects, sender, list, label, filters and text are not to be trusted. */
export type Act =
  | {
      readonly account: string;
      readonly action: `${(typeof SubscriptionEnd.Type)["action"]}Subscription`;
      readonly count: number;
      readonly list: string | null;
      readonly sender: string;
    }
  | {
      readonly account: string;
      readonly action: "CreateFilter" | "DeleteFilter";
      readonly filter: typeof MailFilter.Type;
    }
  | {
      readonly account: string;
      readonly action: "UpdateFilter";
      readonly before: typeof MailFilter.Type;
      readonly filter: typeof MailFilter.Type;
    }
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
    }
  | {
      readonly account: string;
      readonly action: "SetSignature";
      readonly text: string;
    };

type Answer = "approved" | "refused" | "unanswered";

/** Asks the User, and stops asking once `signal` aborts: an answer that comes after is none. */
export type AskUser = (act: Act, signal: AbortSignal) => Promise<Answer>;

const inTurn = () => {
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

export const refusedWith = (
  failure: {
    readonly _tag: string;
    readonly reason?: string;
  },
  status = HTTP_FORBIDDEN
) => Response.json(failure, { status });

/**
 * Does one work of an agent after the other, so that one dialog shows at a time. The work gets `approve`, which asks
 * the User with `ask`: it gives `null` for a yes, else the answer that refuses.
 */
export const approvals = (ask: AskUser) => {
  const oneByOne = inTurn();

  return async <Result>(
    signal: AbortSignal,
    work: (approve: (act: Act) => Promise<Response | null>) => Promise<Result>
  ) =>
    await oneByOne(
      signal,
      async () =>
        await work(async (act) => {
          const said = await inTime(
            PATIENCE_MS,
            signal,
            async (closing) => await ask(act, closing)
          );

          return said === "approved"
            ? null
            : refusedWith({
                _tag:
                  said === "refused" ? "ApprovalRefused" : "ApprovalUnanswered",
              });
        })
    );
};
