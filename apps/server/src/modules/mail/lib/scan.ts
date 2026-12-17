import { Array as Arr, Order } from "effect";
import type { FetchMessageObject, ImapFlow } from "imapflow";

import type { Category } from "@courriel/contracts/mail/category";
import { categoryOf } from "@courriel/contracts/mail/category";

import { categoriesFor, sortInbox } from "#/modules/mail/lib/categories.ts";
import { done } from "#/modules/mail/lib/connection.ts";
import { validDate } from "#/modules/mail/lib/envelope.ts";

const MESSAGES_PER_SCAN = 120;

export const bySequence = Order.mapInput(
  Order.Number,
  ({ seq }: FetchMessageObject) => seq
);

export interface Wanted {
  readonly folder: string;
  readonly grouped?: readonly Category[];
  readonly search?: string;
}

interface Newest {
  readonly date: Date | null;
  readonly seq: number;
}

export type Found = ReadonlyMap<string, Newest>;

export const ofThreads = (ids: readonly string[]) =>
  ids.length === 1
    ? { threadId: ids[0] }
    : { or: ids.map((threadId) => ({ threadId })) };

/**
 * The messages of the selected mailbox that `wanted` lists, and the category each is in. A conversation belongs where
 * its newest message among them is, so it is in one place alone, whichever page finds it.
 */
export const survey = async (
  client: ImapFlow,
  { folder, grouped, search = "" }: Wanted
) => {
  // WARNING: Gmail announces new messages only in answer to a command: without this one, the newest are missing.
  await client.noop();

  const total = client.mailbox === false ? 0 : client.mailbox.exists;

  const [sought, sorted] = await Promise.all([
    search.trim() === "" ? null : client.search({ gmraw: search }),
    sortInbox(client, categoriesFor(folder, grouped)),
  ]);

  const listed =
    sought === null
      ? Array.from({ length: total }, (_, index) => index + 1)
      : done(sought).filter((seq) => seq <= total);

  return {
    isSorted: sorted.size > 0,
    listed: new Set(listed),
    placeOf: (seq: number) => sorted.get(seq) ?? null,
    shown: categoryOf(folder),
  };
};

export type Survey = Awaited<ReturnType<typeof survey>>;

export const messagesIn = (
  { listed, placeOf }: Survey,
  place: Category | null
) => Arr.reverse([...listed].filter((seq) => placeOf(seq) === place));

const withNewerElsewhere = async (
  client: ImapFlow,
  { isSorted, listed }: Survey,
  messages: readonly FetchMessageObject[]
) => {
  const newest = new Map<string, number>();

  for (const { seq, threadId = "" } of messages) {
    newest.set(threadId, Math.max(seq, newest.get(threadId) ?? 0));
  }

  if (!isSorted || newest.size === 0) {
    return new Set<string>();
  }

  const read = new Set(messages.map(({ seq }) => seq));
  const oldest = Math.min(...read);
  const seqs = done(await client.search(ofThreads([...newest.keys()])));

  const others = seqs.filter(
    (seq) => seq > oldest && listed.has(seq) && !read.has(seq)
  );

  const newer =
    others.length === 0
      ? []
      : await client.fetchAll(others.join(","), { threadId: true });

  return new Set(
    newer.flatMap(({ seq, threadId = "" }) =>
      seq > (newest.get(threadId) ?? 0) ? [threadId] : []
    )
  );
};

/** The first `most` conversations of `seqs`, which go from the newest, and the message the rest starts from. */
export const scan = async (
  client: ImapFlow,
  surveyed: Survey,
  {
    atOnce = MESSAGES_PER_SCAN,
    most,
    seqs,
  }: {
    readonly atOnce?: number;
    readonly most: number;
    readonly seqs: readonly number[];
  },
  found: Found = new Map()
): Promise<{ readonly found: Found; readonly next: number | null }> => {
  if (seqs.length === 0) {
    return { found, next: null };
  }

  const messages = await client.fetchAll(seqs.slice(0, atOnce).join(","), {
    internalDate: true,
    threadId: true,
  });

  const left = await withNewerElsewhere(client, surveyed, messages);
  const more = new Map(found);

  for (const { internalDate, seq, threadId = "" } of Arr.sort(
    messages,
    Order.flip(bySequence)
  )) {
    if (!more.has(threadId) && !left.has(threadId)) {
      if (more.size === most) {
        return { found: more, next: seq };
      }

      more.set(threadId, { date: validDate(internalDate), seq });
    }
  }

  return await scan(
    client,
    surveyed,
    { atOnce, most, seqs: seqs.slice(atOnce) },
    more
  );
};
