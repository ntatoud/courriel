import { Array as Arr, Clock, Effect, Option, Order, pipe } from "effect";
import type { FetchMessageObject } from "imapflow";

import { done, withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { senderOf, validDate } from "#/modules/mail/lib/envelope.ts";
import { headerOf } from "#/modules/mail/lib/headers.ts";
import {
  isOfList,
  UNSUBSCRIBE_HEADERS,
  wayIn,
} from "#/modules/mail/lib/unsubscribe.ts";
import type { Way } from "#/modules/mail/lib/unsubscribe.ts";

export const AT_ONCE = 500;

const CHECKED = 200;

const LOOK_FOR_MS = 40_000;

const LIST_ID = "list-id";

const BY_UID = { uid: true } as const;

export interface ListMail {
  readonly address: string;
  readonly date: Date | null;
  readonly list: string | null;
  readonly name: string;
  readonly uid: number;
  readonly way: Way | null;
}

interface Known {
  readonly date: Date | null;
  readonly mail: ListMail | null;
}

const knownBy = new WeakMap<Connection, Map<number, Known>>();

const knownOf = (connection: Connection) => {
  const known = knownBy.get(connection) ?? new Map<number, Known>();
  knownBy.set(connection, known);

  return known;
};

const LIST_START = /^.{0,300}/su;

const UNREADABLE = /[\p{DI}\uFFF9-\uFFFB]/gu;

const SPACES = /[\p{Cc}\s]+/gu;

const listIn = (message: FetchMessageObject) => {
  const header = headerOf(message, LIST_ID);
  const id = /<(?<id>[^<>]+)>/u.exec(header)?.groups?.id ?? header;

  // WARNING: an agent copies this key to name the subscription: one it cannot copy as it is, invisible or endless, names none.
  const list = id.replaceAll(UNREADABLE, "").replaceAll(SPACES, " ").trim();
  const key = (LIST_START.exec(list.toLowerCase())?.[0] ?? "").trim();

  return key === "" ? null : key;
};

const readMessage = (message: FetchMessageObject) => {
  const date = validDate(message.internalDate);
  const { address = "", name = "" } = senderOf(message) ?? {};

  return {
    date,
    mail:
      isOfList(message) && address !== ""
        ? {
            address: address.toLowerCase(),
            date,
            list: listIn(message),
            name,
            uid: message.uid,
            way: wayIn(message, "all"),
          }
        : null,
  } satisfies Known;
};

const read = (connection: Connection, path: string, uids: readonly number[]) =>
  withMailbox(connection.client, path, async () => {
    const known = knownOf(connection);

    const messages = await connection.client.fetchAll(
      uids.join(","),
      {
        envelope: true,
        headers: [LIST_ID, ...UNSUBSCRIBE_HEADERS],
        internalDate: true,
        uid: true,
      },
      BY_UID
    );

    for (const uid of uids) {
      known.set(uid, { date: null, mail: null });
    }

    for (const message of messages) {
      known.set(message.uid, readMessage(message));
    }
  });

const newestFirst = (uids: readonly number[]) =>
  Arr.sort(uids, Order.flip(Order.Number));

const candidates = Effect.fnUntraced(function* candidates(
  connection: Connection,
  path: string,
  sender: string | undefined
) {
  const { client } = connection;

  if (sender !== undefined) {
    return yield* withMailbox(client, path, async () => {
      await client.noop();

      return done(await client.search({ from: sender }, BY_UID));
    });
  }

  const { found, newest } = yield* withMailbox(client, path, async () => {
    await client.noop();

    const total = client.mailbox === false ? 0 : client.mailbox.exists;

    const latest =
      total === 0
        ? []
        : await client.fetchAll(`${Math.max(1, total - CHECKED)}:*`, BY_UID);

    const marked = await client.search(
      { header: { "list-unsubscribe": true } },
      BY_UID
    );

    return {
      found: marked === false || marked === undefined ? [] : marked,
      newest: latest.map(({ uid }) => uid),
    };
  });

  const known = knownOf(connection);
  const unread = newest.filter((uid) => !known.has(uid));

  if (unread.length > 0) {
    yield* read(connection, path, unread);
  }

  // WARNING: nothing says that Gmail's search knows this header: what it misses here, it would miss everywhere in silence.
  const isTrusted =
    found.length > 0 &&
    Arr.difference(
      newest.filter((uid) => (known.get(uid)?.mail ?? null) !== null),
      found
    ).length === 0;

  return isTrusted
    ? found
    : yield* withMailbox(client, path, async () =>
        done(await client.search({ all: true }, BY_UID))
      );
});

/**
 * The mail of lists in the mailbox at `path`, of `sender` or of every one. `since` is how far back it looked when its time
 * ran out: what it read is kept with the connection, so that the next look goes further.
 */
export const look = Effect.fnUntraced(function* look(
  connection: Connection,
  path: string,
  sender?: string
) {
  const known = knownOf(connection);
  const startedAt = yield* Clock.currentTimeMillis;

  const uids = newestFirst(
    yield* candidates(connection, path, sender?.toLowerCase())
  );

  let left = uids.filter((uid) => !known.has(uid));

  while (
    left.length > 0 &&
    (yield* Clock.currentTimeMillis) - startedAt < LOOK_FOR_MS
  ) {
    yield* read(connection, path, left.slice(0, AT_ONCE));
    left = left.slice(AT_ONCE);
  }

  const [stoppedAt = 0] = left;
  const looked = uids.filter((uid) => uid > stoppedAt);

  return {
    mail: looked.flatMap((uid) => known.get(uid)?.mail ?? []),
    since:
      left.length === 0
        ? null
        : pipe(
            looked,
            Arr.findLast((uid) => Option.fromNullishOr(known.get(uid)?.date)),
            Option.getOrElse(() => new Date(startedAt))
          ),
  };
});
