import { Effect } from "effect";

import { withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { pathOf } from "#/modules/mail/lib/folders.ts";

/** The envelopes of the latest messages the User sent; none when the account hides them from IMAP. */
export const latestSent = Effect.fnUntraced(
  function* latestSent(connection: Connection, count: number) {
    const { client } = connection;

    return yield* withMailbox(
      client,
      yield* pathOf(connection, "sent"),
      async () => {
        await client.noop();

        const exists = client.mailbox === false ? 0 : client.mailbox.exists;

        const messages =
          exists === 0
            ? []
            : await client.fetchAll(`${Math.max(1, exists - count + 1)}:*`, {
                envelope: true,
              });

        return messages.flatMap(({ envelope }) => envelope ?? []);
      }
    );
  },
  Effect.catchTag("FolderNotFound", () => Effect.succeed([]))
);
