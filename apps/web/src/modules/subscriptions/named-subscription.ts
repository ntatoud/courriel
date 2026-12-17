import type { Subscription } from "@courriel/contracts/mail/subscription";
import { m } from "@courriel/i18n/messages";

/** A subscription as the list shows it: `calledBy` tells it from the others, even from another list of the same sender. */
export interface NamedSubscription {
  readonly calledBy: string;
  readonly count: string;
  readonly subscription: Subscription;
}

/** `isPartial`: there may be more messages than were counted. */
export const namedSubscriptions = (
  subscriptions: readonly Subscription[],
  isPartial: boolean
) =>
  subscriptions.map((subscription) => {
    const { address, count, list, name } = subscription;
    const shown = name === "" ? address : name;

    const isShared = subscriptions.some(
      (other) => other.address === address && other.list !== list
    );

    return {
      calledBy: isShared && list !== null ? `${shown} (${list})` : shown,
      count: isPartial ? m.subscriptions_at_least({ count }) : String(count),
      subscription,
    } satisfies NamedSubscription;
  });

export const subscriptionKey = ({
  address,
  list,
}: Pick<Subscription, "address" | "list">) => JSON.stringify([address, list]);
