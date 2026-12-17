import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { Schema, Struct } from "effect";

import { Conversation } from "@courriel/contracts/mail/conversation";
import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { Folder } from "@courriel/contracts/mail/folder";

import { isApart } from "#/modules/mail/mail-act.ts";

const STALE_LISTS_MS = 30_000;

/** Where a draft of Gmail is: the conversation it was read in, from `folder`, with the messages beside it. */
export const DraftHome = Schema.Struct({
  folder: Schema.String,
  id: Schema.String,
  messages: Schema.Array(
    Schema.Struct({
      draft: Schema.Boolean,
      messageId: Schema.NullOr(Schema.String),
    })
  ),
});

interface HiddenDraft {
  readonly account: string;
  readonly conversation: Pick<typeof DraftHome.Type, "id" | "messages"> | null;
  readonly deletedAt: number | null;
  readonly hasNewer: boolean;
  readonly place: string;
}

type HiddenDrafts = Map<string, HiddenDraft>;

const byClient = new WeakMap<QueryClient, HiddenDrafts>();

/** The drafts the User deleted, by `Message-ID`, which no answer of Gmail may show again. */
export const hiddenDrafts = (queryClient: QueryClient) => {
  const hidden: HiddenDrafts = byClient.get(queryClient) ?? new Map();
  byClient.set(queryClient, hidden);

  return hidden;
};

const originals = <Answer extends object>() => {
  const known = new WeakMap<Answer, Answer>();

  return {
    keep: (shown: Answer, original: Answer) => {
      known.set(shown, original);

      return shown;
    },
    of: (shown: Answer) => known.get(shown) ?? shown,
  };
};

const conversations = originals<Conversation>();
const lists = originals<ConversationList>();
const folders = originals<Folder>();

export const wholeConversation = conversations.of;

export const wholeFolder = folders.of;

export type Pages = InfiniteData<ConversationList, number | null>;

export const wholePages = (shown: Pages) =>
  ({ ...shown, pages: shown.pages.map(lists.of) }) satisfies Pages;

const isShown =
  (hidden: HiddenDrafts) =>
  ({ messageId }: Pick<ConversationMessage, "messageId">) =>
    messageId === null || !hidden.has(messageId);

/** `shown`, or what Gmail answered when it was drawn from that, without the hidden drafts. */
export const withoutHidden = (
  queryClient: QueryClient,
  shown: Conversation
) => {
  const original = conversations.of(shown);

  const messages = original.messages.filter(isShown(hiddenDrafts(queryClient)));

  return messages.length === original.messages.length
    ? original
    : conversations.keep(
        Conversation.make(Struct.assign(original, { messages })),
        original
      );
};

const isWaiting = ({ deletedAt }: HiddenDraft) => deletedAt === null;

const isJustDeleted = ({ deletedAt }: HiddenDraft) =>
  deletedAt !== null && Date.now() - deletedAt < STALE_LISTS_MS;

/** The mailbox a draft seen from `folder` is in: Gmail keeps Spam and Trash apart from Drafts. */
export const placeOf = (folder: string) =>
  isApart(folder) ? folder : "drafts";

interface Listed {
  readonly account: string;
  readonly folder: string;
}

const draftless = (
  hidden: HiddenDrafts,
  { account, folder }: Listed,
  isConcerned: (draft: HiddenDraft) => boolean
) =>
  new Set(
    [...hidden.values()].flatMap((each) =>
      each.account !== account ||
      each.place !== placeOf(folder) ||
      each.conversation === null ||
      each.hasNewer ||
      !isConcerned(each) ||
      each.conversation.messages
        .filter(isShown(hidden))
        .some(({ draft }) => draft)
        ? []
        : [each.conversation.id]
    )
  );

const withoutDrafts = (
  list: ConversationList,
  folder: string,
  left: ReadonlySet<string>
) =>
  list.conversations.some(({ id }) => left.has(id))
    ? ConversationList.make(
        Struct.assign(list, {
          conversations: list.conversations.flatMap((conversation) => {
            if (!left.has(conversation.id)) {
              return [conversation];
            }

            return folder === "drafts" || conversation.count === 0
              ? []
              : [
                  ConversationSummary.make(
                    Struct.assign(conversation, { hasDraft: false })
                  ),
                ];
          }),
        })
      )
    : list;

/**
 * As `withoutHidden`, for a list of `folder`: a conversation left without a draft loses its mark, or its place. What
 * Gmail has just deleted goes for good, so that a list drawn again long after does not tell of it.
 */
export const listWithoutHidden = (
  queryClient: QueryClient,
  of: Listed,
  shown: ConversationList
) => {
  const hidden = hiddenDrafts(queryClient);
  const deleted = new Map([...hidden].filter(([, each]) => !isWaiting(each)));

  const original = withoutDrafts(
    lists.of(shown),
    of.folder,
    draftless(deleted, of, isJustDeleted)
  );

  const drawn = withoutDrafts(
    original,
    of.folder,
    draftless(hidden, of, (each) => isWaiting(each) || isJustDeleted(each))
  );

  return drawn === original ? original : lists.keep(drawn, original);
};

export const pagesWithoutHidden = (
  queryClient: QueryClient,
  of: Listed,
  shown: Pages
) =>
  ({
    ...shown,
    pages: shown.pages.map((list) => listWithoutHidden(queryClient, of, list)),
  }) satisfies Pages;

export const withFewer = (folder: Folder, gone: number) =>
  Folder.make(
    Struct.assign(folder, { total: Math.max(0, folder.total - gone) })
  );

/** As `withoutHidden`, for the count of Drafts, which Gmail answers without a draft as soon as it is deleted. */
export const foldersWithoutHidden = (
  queryClient: QueryClient,
  account: string,
  shown: readonly Folder[]
) => {
  const waiting = [...hiddenDrafts(queryClient).values()].filter(
    (each) => each.account === account && isWaiting(each)
  );

  return shown.map((folder) => {
    const original = folders.of(folder);
    const hidden = waiting.filter(({ place }) => place === original.id).length;

    return hidden === 0
      ? original
      : folders.keep(withFewer(original, hidden), original);
  });
};
