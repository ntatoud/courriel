import { Array as Arr, Effect, Order } from "effect";
import type { ImapFlow } from "imapflow";

import { MAX_CONVERSATIONS } from "@courriel/contracts/mail/conversation-change";
import { labelFolder } from "@courriel/contracts/mail/folder";
import type {
  FilterRun,
  MailFilter,
} from "@courriel/contracts/mail/mail-filter";

import { attempt, done, withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { changeConversations } from "#/modules/mail/lib/conversation-change.ts";
import { validDate } from "#/modules/mail/lib/envelope.ts";
import { pathOf } from "#/modules/mail/lib/folders.ts";

type Filter = typeof MailFilter.Type;

const BY_UID = { uid: true } as const;

const DAY_MS = 86_400_000;
const SECOND_MS = 1000;

const LONGEST_DELIVERY_LAG_MS = 3_600_000;

const GROUPING = /[(){}"]/gu;
const EXCLUDING = /(?<!\S)-+/gu;

const queryOf = ({ from, subject, to }: Filter) =>
  Object.entries({ from, subject, to })
    .flatMap(([field, words]) =>
      words === null
        ? []
        : [
            `${field}:(${words.replaceAll(GROUPING, " ").replaceAll(EXCLUDING, "").trim()})`,
          ]
    )
    .join(" ");

// WARNING: IMAP searches by day, in the time zone of the server: the day before is sure to hold everything.
const around = (date: Date) => ({
  since: new Date(Math.max(0, date.getTime() - DAY_MS)),
});

const read = async (client: ImapFlow, uids: readonly number[]) => {
  const messages = await Promise.all(
    Arr.chunksOf(uids, MAX_CONVERSATIONS).map(
      async (chunk) =>
        await client.fetchAll(
          chunk.join(","),
          { internalDate: true, threadId: true },
          BY_UID
        )
    )
  );

  return messages
    .flat()
    .flatMap(({ emailId = "", internalDate, threadId = "", uid }) => {
      const date = validDate(internalDate);

      return date === null ? [] : [{ date, id: emailId, threadId, uid }];
    });
};

const find = async (
  client: ImapFlow,
  filters: readonly Filter[],
  { recent, since }: { readonly recent: Date; readonly since: Date }
) => {
  await client.noop();

  const lately = done(await client.search(around(recent), BY_UID));

  const found = await Promise.all(
    filters.map(async (filter) => ({
      filter,
      uids: new Set(
        done(
          await client.search(
            { ...around(since), gmraw: queryOf(filter) },
            BY_UID
          )
        )
      ),
    }))
  );

  const messages = await read(client, [
    ...new Set([...lately, ...found.flatMap(({ uids }) => [...uids])]),
  ]);

  return messages.map((message) => ({
    ...message,
    filters: found.flatMap(({ filter, uids }) =>
      uids.has(message.uid) ? [filter] : []
    ),
  }));
};

const actionOf = (filters: readonly Filter[]) => ({
  _tag: "File" as const,
  add: [...new Set(filters.map(({ label }) => labelFolder(label)))],
  remove: filters.every(({ keepsInbox }) => keepsInbox) ? [] : ["inbox"],
});

/** Files the messages of the inbox that came since the last run and match `filters`, each message on its own, as Gmail's filters do. */
export const runFilters = Effect.fn("runFilters")(function* runFilters(
  connection: Connection,
  { filters, progress }: typeof FilterRun.Type
) {
  const { client } = connection;
  const { seen, since } = progress;

  // WARNING: Gmail creates the label it is asked to add: a filter would bring back the one the User deleted.
  const mailboxes = yield* attempt(async () => await client.list());
  const labels = new Set(mailboxes.map(({ path }) => path));

  const recent = Arr.max(
    [since, new Date(Date.now() - LONGEST_DELIVERY_LAG_MS)],
    Order.Date
  );

  const messages = yield* withMailbox(
    client,
    yield* pathOf(connection, "inbox"),
    async () =>
      await find(
        client,
        filters.filter(({ label }) => labels.has(label)),
        { recent, since }
      )
  );

  const known = new Set(seen.map(({ id }) => id));

  // WARNING: Gmail dates a message to the second: one of the very second of `since` would look older.
  const start = Math.floor(since.getTime() / SECOND_MS) * SECOND_MS;

  const matched = messages.filter(
    (message) =>
      message.filters.length > 0 &&
      message.date.getTime() >= start &&
      !known.has(message.id)
  );

  const alike = Arr.groupBy(matched, (message) =>
    JSON.stringify(actionOf(message.filters))
  );

  for (const group of Object.values(alike)) {
    for (const chunk of Arr.chunksOf(group, MAX_CONVERSATIONS)) {
      yield* changeConversations(connection, {
        action: actionOf(group[0].filters),
        folder: "inbox",
        ids: [...new Set(chunk.map(({ threadId }) => threadId))],
        messages: chunk.map(({ id }) => id),
      });
    }
  }

  return {
    filed: matched.length,
    progress: {
      seen: [
        ...seen,
        ...messages.flatMap(({ date, id }) =>
          known.has(id) ? [] : [{ date, id }]
        ),
      ].filter(({ date }) => date >= recent),
      since: recent,
    },
  };
});
