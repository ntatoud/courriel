import { Effect } from "effect";

import { done, withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { pathOf } from "#/modules/mail/lib/folders.ts";
import { messagesIn, scan, survey } from "#/modules/mail/lib/scan.ts";
import type { Wanted } from "#/modules/mail/lib/scan.ts";

const WHOLE = { atOnce: 500, most: Number.POSITIVE_INFINITY } as const;

export const listConversationIds = Effect.fn("listConversationIds")(
  function* listConversationIds(connection: Connection, wanted: Wanted) {
    const { client } = connection;

    return yield* withMailbox(
      client,
      yield* pathOf(connection, wanted.folder),
      async () => {
        const surveyed = await survey(client, wanted);
        const seqs = messagesIn(surveyed, surveyed.shown);

        const [unseen, { found }] = await Promise.all([
          client.search({ seen: false }),
          scan(client, surveyed, { ...WHOLE, seqs }),
        ]);

        const unread = new Set(done(unseen));

        const toRead = await scan(client, surveyed, {
          ...WHOLE,
          seqs: seqs.filter((seq) => unread.has(seq)),
        });

        return [...found.keys()].map((id) => ({
          id,
          unread: toRead.found.has(id),
        }));
      }
    );
  }
);
