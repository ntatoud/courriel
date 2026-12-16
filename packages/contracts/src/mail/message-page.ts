import { Schema } from "effect";

import { MessageSummary } from "#/mail/message-summary.ts";

export const MESSAGES_PER_PAGE = 50;

/** One page of every message of the account, the newest first. */
export class MessagePage extends Schema.Class<
  MessagePage,
  { readonly brand: unique symbol }
>("MessagePage")({
  messages: Schema.Array(MessageSummary),
  total: Schema.Int,
}) {}
