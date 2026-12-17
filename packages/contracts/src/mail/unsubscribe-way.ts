import { Schema } from "effect";

/**
 * How a sender lets the User off its list: `OneClick` and `Mail` are done by the server, with a request to the sender or
 * a message from the account. `Page` is an `https:` page of the sender, which only the User can fill.
 */
export const UnsubscribeWay = Schema.Union([
  Schema.TaggedStruct("OneClick", {}),
  Schema.TaggedStruct("Mail", {}),
  Schema.TaggedStruct("Page", { url: Schema.String }),
]);
