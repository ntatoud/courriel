import { Schema } from "effect";

import { ConversationGroup } from "#/mail/conversation-group.ts";
import { ConversationSummary } from "#/mail/conversation-summary.ts";

/** Conversations of a folder, the newest first; `next` asks for those after them, `null` after the last. `groups` comes with the first page of an inbox asked to set categories apart. */
export class ConversationList extends Schema.Class<
  ConversationList,
  { readonly brand: unique symbol }
>("ConversationList")({
  conversations: Schema.Array(ConversationSummary),
  groups: Schema.optionalKey(Schema.Array(ConversationGroup)),
  next: Schema.NullOr(Schema.Int),
}) {}
