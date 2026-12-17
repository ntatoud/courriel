import { Effect } from "effect";
import { HttpServerResponse } from "effect/http";

import { AttachmentNotFound } from "@courriel/contracts/mail/errors";

import { withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { wholePathOf } from "#/modules/mail/lib/folders.ts";
import { decodePart, fetchParts, partsOf } from "#/modules/mail/lib/parts.ts";

export const HARMLESS_IMAGE = /^image\/(?:avif|gif|jpeg|png|webp)$/u;

const OCTETS = "application/octet-stream";

/** For a file someone else chose: opened as a page of the app, its scripts would read the User's mail. */
export const HARMLESS_HEADERS = {
  "content-security-policy": "default-src 'none'; sandbox",
  "x-content-type-options": "nosniff",
};

interface Wanted {
  readonly folder: string;
  readonly part: string;
  readonly uid: number;
}

export const readFile = Effect.fn("readFile")(function* readFile(
  connection: Connection,
  { folder, part: key, uid }: Wanted
) {
  const { client } = connection;

  const found = yield* withMailbox(
    client,
    yield* wholePathOf(connection, folder),
    async () => {
      const message = await client.fetchOne(
        String(uid),
        { bodyStructure: true },
        { uid: true }
      );

      const part =
        message === false
          ? undefined
          : partsOf(message.bodyStructure).find((each) => each.part === key);

      if (part === undefined) {
        return null;
      }

      const contents = await fetchParts(client, [{ parts: [part], uid }]);
      const content = contents.get(uid)?.get(key);

      return content === undefined
        ? null
        : {
            content: decodePart(part, content),
            name: part.name ?? key,
            type: part.type,
          };
    }
  );

  return found ?? (yield* Effect.fail(AttachmentNotFound.make({})));
});

export const readAttachment = Effect.fn("readAttachment")(
  function* readAttachment(connection: Connection, wanted: Wanted) {
    const { content, name, type } = yield* readFile(connection, wanted);

    return HttpServerResponse.uint8Array(content, {
      contentType: HARMLESS_IMAGE.test(type) ? type : OCTETS,
      headers: {
        ...HARMLESS_HEADERS,
        "cache-control": "private, max-age=31536000, immutable",
        "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      },
    });
  }
);
