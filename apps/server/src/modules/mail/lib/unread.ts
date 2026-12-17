import { Array as Arr } from "effect";
import type { FetchMessageObject, FetchQueryObject, ImapFlow } from "imapflow";
import { packMessageRange } from "imapflow/lib/tools";

import { inPrimary } from "#/modules/mail/lib/categories.ts";
import { done } from "#/modules/mail/lib/connection.ts";

const BY_UID = { uid: true } as const;
const UNREAD = { seen: false } as const;

const MESSAGES_PER_FETCH = 1000;
const MOST_READ_WHOLE = 10_000;

const findUnread = async (client: ImapFlow) =>
  done(await client.search(UNREAD, BY_UID));

const findUnreadPrimary = async (client: ImapFlow) =>
  await inPrimary(client, UNREAD);

const fetchEach = async (
  client: ImapFlow,
  uids: readonly number[],
  query: FetchQueryObject
) => {
  const messages = await Promise.all(
    Arr.chunksOf(uids, MESSAGES_PER_FETCH).map(
      async (chunk) =>
        await client.fetchAll(packMessageRange(chunk), query, BY_UID)
    )
  );

  return messages.flat();
};

const countThreads = (messages: readonly FetchMessageObject[]) =>
  new Set(messages.map(({ threadId }) => threadId)).size;

/** How many conversations have an unread message in the selected mailbox: in the inbox, one of Primary, as Gmail counts with its tabs on. */
export const countUnreadHere = async (
  client: ImapFlow,
  { isInbox }: { readonly isInbox: boolean }
) => {
  // WARNING: Gmail announces new messages only in answer to a command: without this one, the newest are missing.
  await client.noop();

  const uids = await (isInbox ? findUnreadPrimary : findUnread)(client);

  return countThreads(await fetchEach(client, uids, { threadId: true }));
};

/** The unread conversations of every label, by its name, in one pass over All Mail, which is selected: `null` when it holds too many unread messages for that. */
export const countUnreadByLabel = async (client: ImapFlow) => {
  await client.noop();

  const uids = await findUnread(client);

  if (uids.length > MOST_READ_WHOLE) {
    return null;
  }

  const messages = await fetchEach(client, uids, {
    labels: true,
    threadId: true,
  });

  const labelled = messages.flatMap((message) =>
    [...(message.labels ?? [])].map((label) => ({ label, message }))
  );

  return new Map(
    Object.entries(Arr.groupBy(labelled, ({ label }) => label)).map(
      ([label, each]) => [
        label,
        countThreads(each.map(({ message }) => message)),
      ]
    )
  );
};
