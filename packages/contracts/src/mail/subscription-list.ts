import { Schema } from "effect";

import { Subscription } from "#/mail/subscription.ts";

/**
 * The subscriptions of an account, those with the most messages first. `since` is how far back it looked when that is
 * not all the mail, and `inboxOnly` that Gmail hides the archived mail from IMAP: the counts then leave messages out.
 */
export class SubscriptionList extends Schema.Class<
  SubscriptionList,
  { readonly brand: unique symbol }
>("SubscriptionList")({
  inboxOnly: Schema.Boolean,
  since: Schema.NullOr(Schema.DateFromString),
  subscriptions: Schema.Array(Subscription),
}) {}
