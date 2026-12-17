import { Schema } from "effect";

import { Correspondent } from "#/mail/correspondent.ts";

const File = Schema.Struct({
  content: Schema.Uint8ArrayFromBase64,
  name: Schema.String,
  type: Schema.String,
});

const ForwardedFile = Schema.Struct({
  folder: Schema.String,
  part: Schema.String,
  uid: Schema.Int,
});

const People = Schema.Array(Correspondent);

/**
 * What the User writes, to send or to keep as a draft. `forwarded` are files of messages already in the account, which
 * the server attaches without a round trip through the device. `replaces` is the `Message-ID` of the draft it was kept
 * as, removed once this one is safe.
 */
export const OutgoingMessage = Schema.Struct({
  bcc: People,
  cc: People,
  files: Schema.Array(File),
  forwarded: Schema.Array(ForwardedFile),
  html: Schema.String,
  inReplyTo: Schema.NullOr(Schema.String),
  references: Schema.Array(Schema.String),
  replaces: Schema.NullOr(Schema.String),
  subject: Schema.String,
  text: Schema.String,
  to: People,
});
