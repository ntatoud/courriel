import { useQueryClient } from "@tanstack/react-query";
import { Effect, Result } from "effect";

import { SubscriptionList } from "@courriel/contracts/mail/subscription-list";
import { useMutation } from "@courriel/effect-query/use-mutation";
import { m } from "@courriel/i18n/messages";
import { toast } from "@courriel/ui/toast";

import { api } from "#/lib/api.ts";
import { useAccount } from "#/modules/accounts/account-context.ts";
import {
  refreshMail,
  subscriptionsQuery,
} from "#/modules/mail/mail-queries.ts";
import { subscriptionKey } from "#/modules/subscriptions/named-subscription.ts";
import type { NamedSubscription } from "#/modules/subscriptions/named-subscription.ts";
import { failureWords } from "#/modules/subscriptions/subscription-ends.ts";
import type { EndAction } from "#/modules/subscriptions/subscription-ends.ts";

const doneWords = (
  action: EndAction,
  said: { readonly count: number; readonly name: string },
  isFinishedOnPage: boolean
) => {
  if (action === "Unsubscribe") {
    return m.mail_unsubscribe_sent(said);
  }

  if (action === "UnsubscribeAndTrash") {
    return m.subscriptions_ended(said);
  }

  return isFinishedOnPage
    ? m.subscriptions_moved_page(said)
    : m.subscriptions_moved(said);
};

const moveFocusOffRow = (key: string) => {
  const row = document.querySelector(
    `[data-subscription="${CSS.escape(key)}"]`
  );

  if (row?.contains(document.activeElement) === true) {
    const beside = row.nextElementSibling ?? row.previousElementSibling;

    (
      beside?.querySelector("button") ?? row.closest<HTMLElement>("section")
    )?.focus();
  }
};

/** Has the server end a subscription, as far as `action` says, and takes it off the list once its mail is in the trash. */
export const useEndSubscription = () => {
  const account = useAccount();
  const queryClient = useQueryClient();
  const { queryKey } = subscriptionsQuery(account);

  const { mutate } = useMutation(
    api.mail.endSubscription.mutationOptions({
      gcTime: Infinity,
      scope: { id: `subscriptions ${account}` },
    })
  );

  const takeOff = async (gone: string) => {
    await queryClient.cancelQueries({ queryKey });
    moveFocusOffRow(gone);

    queryClient.setQueryData(queryKey, (listed) =>
      listed === undefined
        ? undefined
        : SubscriptionList.make({
            inboxOnly: listed.inboxOnly,
            since: listed.since,
            subscriptions: listed.subscriptions.filter(
              (each) => subscriptionKey(each) !== gone
            ),
          })
    );
  };

  return async (
    { calledBy: name, subscription }: NamedSubscription,
    action: EndAction,
    isFinishedOnPage = false
  ) => {
    const { address, list } = subscription;

    const id = toast.loading(
      action === "Trash"
        ? m.subscriptions_moving({ name })
        : m.mail_unsubscribe_sending({ name })
    );

    const ended = await Effect.runPromise(
      Effect.result(
        mutate({ payload: { action, address, list }, query: { account } })
      )
    );

    if (Result.isFailure(ended)) {
      const { _tag: tag } = ended.failure;
      toast.error(failureWords(name, { action, tag }), { id });
    } else {
      const said = { count: ended.success.moved, name };
      toast.success(doneWords(action, said, isFinishedOnPage), { id });

      if (action !== "Unsubscribe") {
        await takeOff(subscriptionKey(subscription));
      }
    }

    await refreshMail(queryClient, account);
  };
};
