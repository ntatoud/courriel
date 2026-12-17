import { Schema } from "effect";

import { Subscription } from "#/mail/subscription.ts";

const { address, list } = Subscription.fields;

/** What to do with a subscription. `Trash` alone is for the mail left once the unsubscribing is done, or cannot be. */
export const SubscriptionEnd = Schema.Struct({
  action: Schema.Literals(["Unsubscribe", "UnsubscribeAndTrash", "Trash"]),
  address,
  list,
});
