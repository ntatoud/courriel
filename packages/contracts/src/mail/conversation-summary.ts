import { Schema } from "effect";

import { Correspondent } from "#/mail/message-summary.ts";

/**
 * A conversation as a list shows it, from its messages outside Spam and Trash unless the list is one of those.
 * `count` leaves the drafts out, `date` is when the newest message of the listed folder came, `folders` are ids of
 * `Folder`, `senders` go from the oldest, and `snippet` starts the text of the newest message.
 */
export class ConversationSummary extends Schema.Class<
  ConversationSummary,
  { readonly brand: unique symbol }
>("ConversationSummary")({
  count: Schema.Int,
  date: Schema.NullOr(Schema.DateFromString),
  folders: Schema.Array(Schema.String),
  hasAttachments: Schema.Boolean,
  hasDraft: Schema.Boolean,
  id: Schema.String,
  senders: Schema.Array(Correspondent),
  snippet: Schema.String,
  starred: Schema.Boolean,
  subject: Schema.String,
  to: Schema.Array(Correspondent),
  unread: Schema.Boolean,
}) {}
