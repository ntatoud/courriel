import { useMutationState } from "@tanstack/react-query";
import { Option, Schema } from "effect";

import { SubscriptionEnd } from "@courriel/contracts/mail/subscription-end";
import { m } from "@courriel/i18n/messages";

import { api } from "#/lib/api.ts";
import { useAccount } from "#/modules/accounts/account-context.ts";
import { subscriptionKey } from "#/modules/subscriptions/named-subscription.ts";

export type EndAction = (typeof SubscriptionEnd.Type)["action"];

export interface FailedEnd {
  readonly action: EndAction;
  readonly tag: string;
}

const asked = Schema.decodeUnknownOption(
  Schema.Struct({
    payload: SubscriptionEnd,
    query: Schema.Struct({ account: Schema.String }),
  })
);

const tagged = Schema.decodeUnknownOption(
  Schema.Struct({ _tag: Schema.String })
);

const NOTHING_DONE: ReadonlySet<string> = new Set([
  "MailCredentialsRefused",
  "MailNotConnected",
  "MailUnreachable",
  "UnsubscribeFailed",
]);

const isOnlyMailLeft = ({ action, tag }: FailedEnd) =>
  action !== "Trash" && tag === "MailNotMoved";

/** What to tell the User when ending the subscription to `name` failed: what was done, and what was not. */
export const failureWords = (name: string, failed: FailedEnd) => {
  const { action, tag } = failed;

  if (tag === "SubscriptionNotFound") {
    return m.subscriptions_gone({ name });
  }

  if (action === "Trash") {
    return m.subscriptions_trash_failed({ name });
  }

  if (isOnlyMailLeft(failed)) {
    return m.subscriptions_not_moved({ name });
  }

  if (tag === "UnsubscribeNeedsUser") {
    return m.subscriptions_needs_page({ name });
  }

  return NOTHING_DONE.has(tag)
    ? m.subscriptions_end_failed({ name })
    : m.subscriptions_end_unknown({ name });
};

/** What was asked of each subscription since the app opened, whichever page is on screen: a retry never unsubscribes twice. */
export const useSubscriptionEnds = () => {
  const account = useAccount();

  const ends = useMutationState({
    filters: { mutationKey: api.mail.endSubscription.key() },
    select: ({ state: { error, status, variables } }) =>
      Option.map(asked(variables), ({ payload, query }) => ({
        account: query.account,
        action: payload.action,
        key: subscriptionKey(payload),
        status,
        tag: Option.match(tagged(error), {
          onNone: () => "",
          onSome: ({ _tag }) => _tag,
        }),
      })),
  });

  return (subscription: Parameters<typeof subscriptionKey>[0]) => {
    const key = subscriptionKey(subscription);

    const all = ends.flatMap((end) =>
      Option.toArray(
        end.pipe(
          Option.filter((each) => each.account === account && each.key === key)
        )
      )
    );

    const since = all.slice(
      all.map(({ status }) => status).lastIndexOf("success") + 1
    );

    const last = since.at(-1);

    return {
      failed: last?.status === "error" ? last : null,
      isBusy: last?.status === "pending",
      isUnsubscribed: since.some(isOnlyMailLeft),
    };
  };
};
