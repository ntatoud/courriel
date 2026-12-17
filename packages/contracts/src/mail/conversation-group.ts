import { Schema } from "effect";

import { CATEGORIES } from "#/mail/category.ts";
import { Correspondent } from "#/mail/correspondent.ts";

/**
 * A category set apart from the inbox: when its newest message came, who sent the latest conversations, the newest
 * first, and how many of its messages are unread.
 */
export class ConversationGroup extends Schema.Class<
  ConversationGroup,
  { readonly brand: unique symbol }
>("ConversationGroup")({
  category: Schema.Literals(CATEGORIES),
  date: Schema.NullOr(Schema.DateFromString),
  senders: Schema.Array(Correspondent),
  unread: Schema.Int,
}) {}
