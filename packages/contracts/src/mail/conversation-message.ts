import { Schema } from "effect";

import { Correspondent } from "#/mail/correspondent.ts";
import { UnsubscribeWay } from "#/mail/unsubscribe-way.ts";

export const Attachment = Schema.Struct({
  name: Schema.String,
  part: Schema.String,
  size: Schema.Int,
  type: Schema.String,
});

/**
 * `html` comes from the sender as it is: never render it outside a sandbox. `messageId` is its `Message-ID`, which a
 * reply names after `references`, those of the messages it follows.
 * `received` is false for a draft and for what the User sent, from any of their addresses.
 * `authenticated` is whether Gmail checked that it comes from the domain of `from` (DMARC).
 */
export class ConversationMessage extends Schema.Class<
  ConversationMessage,
  { readonly brand: unique symbol }
>("ConversationMessage")({
  attachments: Schema.Array(Attachment),
  authenticated: Schema.Boolean,
  bcc: Schema.Array(Correspondent),
  cc: Schema.Array(Correspondent),
  date: Schema.NullOr(Schema.DateFromString),
  draft: Schema.Boolean,
  from: Schema.NullOr(Correspondent),
  html: Schema.NullOr(Schema.String),
  messageId: Schema.NullOr(Schema.String),
  received: Schema.Boolean,
  references: Schema.Array(Schema.String),
  replyTo: Schema.Array(Correspondent),
  starred: Schema.Boolean,
  subject: Schema.String,
  text: Schema.NullOr(Schema.String),
  to: Schema.Array(Correspondent),
  uid: Schema.Int,
  unread: Schema.Boolean,
  unsubscribe: Schema.NullOr(UnsubscribeWay),
}) {}
