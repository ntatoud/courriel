import { Schema } from "effect";

import { Correspondent, messageHeader } from "#/mail/message-summary.ts";

/** `html` comes from the sender as it is: never render it outside a sandbox. */
export class Message extends Schema.Class<
  Message,
  { readonly brand: unique symbol }
>("Message")({
  ...messageHeader,
  attachments: Schema.Array(Schema.String),
  html: Schema.NullOr(Schema.String),
  text: Schema.NullOr(Schema.String),
  to: Schema.Array(Correspondent),
}) {}
