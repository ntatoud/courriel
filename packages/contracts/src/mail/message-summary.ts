import { Schema } from "effect";

export const Correspondent = Schema.Struct({
  address: Schema.String,
  name: Schema.String,
});

/** What a message shows in the list and once open. */
export const messageHeader = {
  date: Schema.NullOr(Schema.DateFromString),
  from: Schema.NullOr(Correspondent),
  subject: Schema.String,
  uid: Schema.Int,
};

export class MessageSummary extends Schema.Class<
  MessageSummary,
  { readonly brand: unique symbol }
>("MessageSummary")({
  ...messageHeader,
  read: Schema.Boolean,
}) {}
