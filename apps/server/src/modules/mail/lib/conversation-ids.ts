import { Effect } from "effect";

import { withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { pathOf } from "#/modules/mail/lib/folders.ts";
import { placedHere } from "#/modules/mail/lib/placement.ts";
import { survey } from "#/modules/mail/lib/scan.ts";
import type { Wanted } from "#/modules/mail/lib/scan.ts";

export const listConversationIds = Effect.fn("listConversationIds")(
  function* listConversationIds(connection: Connection, wanted: Wanted) {
    const { client } = connection;

    return yield* withMailbox(
      client,
      yield* pathOf(connection, wanted.folder),
      async () => await placedHere(client, await survey(client, wanted))
    );
  }
);
