import type { OutgoingMessage } from "@courriel/contracts/mail/outgoing-message";

import type { Draft } from "#/modules/compose/draft.ts";
import { sentHtml, textOf } from "#/modules/compose/message-html.ts";

const OCTETS = "application/octet-stream";

export const outgoingOf = async ({
  bcc,
  cc,
  files,
  forwarded,
  html: own,
  inReplyTo,
  quote,
  references,
  replaces,
  subject,
  to,
}: Draft) => {
  const html = sentHtml(own, quote);

  return {
    bcc,
    cc,
    files: await Promise.all(
      files.map(async ({ file }) => ({
        content: new Uint8Array(await file.arrayBuffer()),
        name: file.name,
        type: file.type || OCTETS,
      }))
    ),
    forwarded: forwarded.map(({ folder, part, uid }) => ({
      folder,
      part,
      uid,
    })),
    html,
    inReplyTo,
    references,
    replaces,
    subject,
    text: textOf(html),
    to,
  } satisfies typeof OutgoingMessage.Type;
};
