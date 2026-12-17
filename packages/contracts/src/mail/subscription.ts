import { Schema } from "effect";

import { UnsubscribeWay } from "#/mail/unsubscribe-way.ts";

/**
 * The messages with a `List-Unsubscribe` that share an `address`, in lower case, and a `List-Id`, `list`, if any: those
 * two name it. `count` is how many there are, `date` when the newest came, and `way` how that one lets the User off,
 * `null` when it names none that works.
 */
export class Subscription extends Schema.Class<
  Subscription,
  { readonly brand: unique symbol }
>("Subscription")({
  address: Schema.String,
  count: Schema.Int,
  date: Schema.NullOr(Schema.DateFromString),
  list: Schema.NullOr(Schema.String),
  name: Schema.String,
  way: Schema.NullOr(UnsubscribeWay),
}) {}
