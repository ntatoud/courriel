import { Effect, pipe } from "effect";
import type { SendMailOptions } from "nodemailer";

import type { OutgoingMessage } from "@courriel/contracts/mail/outgoing-message";

import { readFile } from "#/modules/mail/lib/attachment.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { peopleOf } from "#/modules/mail/lib/envelope.ts";
import { latestSent } from "#/modules/mail/lib/sent.ts";

const peopleTo = (people: (typeof OutgoingMessage.Type)["to"]) =>
  people.map(({ address, name }) => ({ address, name }));

/**
 * A message as the mail library takes it, the images in its text turned into files it shows, as Gmail drops the others. IMAP does not tell the name of the User, so it is the one they last sent a
 * message under.
 */
export const compose = Effect.fn("compose")(function* compose(
  connection: Connection,
  {
    from,
    message,
  }: { readonly from: string; readonly message: typeof OutgoingMessage.Type }
) {
  const [latest] = yield* latestSent(connection, 1);
  const [sender] = peopleOf(latest?.from);

  const forwarded = yield* pipe(
    message.forwarded,
    Effect.forEach((file) => readFile(connection, file))
  );

  return {
    attachDataUrls: true,
    attachments: [...forwarded, ...message.files].map(
      ({ content, name, type }) => ({
        content: Buffer.from(content),
        contentType: type,
        filename: name,
      })
    ),
    bcc: peopleTo(message.bcc),
    cc: peopleTo(message.cc),
    disableFileAccess: true,
    disableUrlAccess: true,
    from: { address: from, name: sender?.name ?? "" },
    html: message.html,
    inReplyTo: message.inReplyTo ?? undefined,
    references: [...message.references],
    subject: message.subject,
    text: message.text,
    to: peopleTo(message.to),
  } satisfies SendMailOptions;
});
