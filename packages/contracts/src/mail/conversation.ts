import { Schema } from "effect";

import { ConversationMessage } from "#/mail/conversation-message.ts";

/** A conversation with its messages, the oldest first. */
export class Conversation extends Schema.Class<
  Conversation,
  { readonly brand: unique symbol }
>("Conversation")({
  folders: Schema.Array(Schema.String),
  id: Schema.String,
  messages: Schema.Array(ConversationMessage),
  subject: Schema.String,
}) {}
