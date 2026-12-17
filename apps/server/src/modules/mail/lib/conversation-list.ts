import { Array as Arr, Effect, Struct } from "effect";
import type { FetchMessageObject, ImapFlow } from "imapflow";

import { categoryOf } from "@courriel/contracts/mail/category";
import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";

import { inPrimary } from "#/modules/mail/lib/categories.ts";
import { done, withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { readGroups } from "#/modules/mail/lib/conversation-groups.ts";
import {
  hasFlag,
  isDraft,
  newestReceivedOf,
  peopleOf,
  senderOf,
  withInboxLabel,
} from "#/modules/mail/lib/envelope.ts";
import { foldersOf, pathOf, wholePathOf } from "#/modules/mail/lib/folders.ts";
import { isText, partsOf } from "#/modules/mail/lib/parts.ts";
import {
  bySequence,
  messagesIn,
  ofThreads,
  scan,
  survey,
} from "#/modules/mail/lib/scan.ts";
import type { Wanted } from "#/modules/mail/lib/scan.ts";
import { readSnippets } from "#/modules/mail/lib/snippet.ts";

const CONVERSATIONS_PER_PAGE = 40;

export const uidsOf = async (client: ImapFlow, ids: readonly string[]) =>
  done(await client.search(ofThreads(ids), { uid: true }));

type Found = Awaited<ReturnType<typeof scan>>["found"];

const unreadFoldersOf = (
  unread: readonly FetchMessageObject[],
  folder: string,
  isPrimary: (message: FetchMessageObject) => boolean
) => {
  if (folder === "spam" || folder === "trash") {
    return unread.length > 0 ? [folder] : [];
  }

  return [
    ...new Set(
      unread.flatMap((message) =>
        foldersOf(message.labels ?? []).filter(
          (id) => id !== "inbox" || isPrimary(message)
        )
      )
    ),
  ];
};

const summaryOf = (
  id: string,
  date: Date | null,
  messages: Arr.NonEmptyReadonlyArray<FetchMessageObject>,
  {
    folder,
    isPrimary,
    snippetOf,
  }: {
    readonly folder: string;
    readonly isPrimary: (message: FetchMessageObject) => boolean;
    readonly snippetOf: (message: FetchMessageObject) => string;
  }
) => {
  const sent = messages.filter((message) => !isDraft(message));
  const newest = Arr.lastNonEmpty(messages);
  const unread = messages.filter((message) => !hasFlag(message, "Seen"));

  return ConversationSummary.make({
    count: sent.length,
    date,
    folders: foldersOf(messages.flatMap(({ labels = [] }) => [...labels])),
    hasAttachments: messages.some(({ bodyStructure }) =>
      partsOf(bodyStructure).some(
        (part) => !isText(part) && part.name !== null && part.id === null
      )
    ),
    hasDraft: sent.length < messages.length,
    id,
    primary: (unread.length > 0 ? unread : [newestReceivedOf(messages)]).some(
      isPrimary
    ),
    senders: sent.flatMap((message) => senderOf(message) ?? []),
    snippet: snippetOf(newest),
    starred: messages.some((message) => hasFlag(message, "Flagged")),
    subject: messages[0].envelope?.subject ?? "",
    to: peopleOf(newest.envelope?.to),
    unread: unread.length > 0,
    unreadIn: unreadFoldersOf(unread, folder, isPrimary),
  });
};

const describe = async (
  connection: Connection,
  folder: string,
  found: Found
) => {
  const uids = await uidsOf(connection.client, [...found.keys()]);

  const range = uids.join(",");

  const [messages, primary] = await Promise.all([
    connection.client.fetchAll(
      range,
      {
        bodyStructure: true,
        envelope: true,
        flags: true,
        internalDate: true,
        labels: true,
        threadId: true,
      },
      { uid: true }
    ),
    inPrimary(connection.client, { uid: range }),
  ]);

  const ofPrimary = new Set(primary);

  const conversations = Arr.groupBy(
    Arr.sort(withInboxLabel(connection.client, messages), bySequence),
    ({ threadId = "" }) => threadId
  );

  const snippetOf = await readSnippets(
    connection,
    Object.values(conversations).map((each) => Arr.lastNonEmpty(each))
  );

  return [...found].flatMap(([id, { date }]) => {
    const each = conversations[id] ?? [];

    return Arr.isReadonlyArrayNonEmpty(each)
      ? [
          summaryOf(id, date, each, {
            folder,
            isPrimary: ({ uid }) => ofPrimary.has(uid),
            snippetOf,
          }),
        ]
      : [];
  });
};

/**
 * A page of the conversations of a folder, from the sequence number `before`: paging by it is safe, as a message that
 * goes only moves those above it down, so a page may repeat a conversation but never skips one. `browsing` finds them in the folder's own mailbox; `reading` then reads them
 * whole, also the messages the folder leaves out, such as the User's replies.
 */
export const listConversations = Effect.fn("listConversations")(
  function* listConversations(
    { browsing, reading }: { browsing: Connection; reading: Connection },
    { before, ...wanted }: Wanted & { readonly before?: number }
  ) {
    const { folder } = wanted;

    const { found, groups, next } = yield* withMailbox(
      browsing.client,
      yield* pathOf(browsing, folder),
      async () => {
        const surveyed = await survey(browsing.client, wanted);

        const page = await scan(browsing.client, surveyed, {
          most: CONVERSATIONS_PER_PAGE,
          seqs: messagesIn(surveyed, surveyed.shown).filter(
            (seq) => before === undefined || seq <= before
          ),
        });

        const isGrouped =
          folder === "inbox" &&
          before === undefined &&
          wanted.grouped !== undefined;

        return {
          ...page,
          groups: isGrouped
            ? await readGroups(browsing.client, surveyed, wanted)
            : null,
        };
      }
    );

    const rest = { next, ...(groups !== null && { groups }) };

    if (found.size === 0) {
      return ConversationList.make({ conversations: [], ...rest });
    }

    const conversations = yield* withMailbox(
      reading.client,
      yield* wholePathOf(reading, folder),
      async () => await describe(reading, folder, found)
    );

    return ConversationList.make({
      conversations: conversations.map((conversation) =>
        categoryOf(folder) === null
          ? conversation
          : ConversationSummary.make(
              Struct.assign(conversation, {
                folders: [...conversation.folders, folder],
              })
            )
      ),
      ...rest,
    });
  }
);
