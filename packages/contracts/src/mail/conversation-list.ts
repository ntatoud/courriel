import { Schema } from "effect";

import { ConversationSummary } from "#/mail/conversation-summary.ts";

/** Conversations of a folder, the newest first; `next` asks for those after them, `null` after the last. */
export class ConversationList extends Schema.Class<
  ConversationList,
  { readonly brand: unique symbol }
>("ConversationList")({
  conversations: Schema.Array(ConversationSummary),
  next: Schema.NullOr(Schema.Int),
}) {}
