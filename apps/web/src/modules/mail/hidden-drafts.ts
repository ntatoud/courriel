import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { Struct } from "effect";

import { Conversation } from "@courriel/contracts/mail/conversation";
import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { Folder } from "@courriel/contracts/mail/folder";

import { isApart } from "#/modules/mail/mail-act.ts";

const STALE_LISTS_MS = 30_000;

interface HiddenDraft {
  readonly account: string;
  readonly conversation: Conversation | null;
  readonly deletedAt: number | null;
  readonly hasNewer: boolean;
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
  ({ messageId }: ConversationMessage) =>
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

const isListed = ({ deletedAt, hasNewer }: HiddenDraft) =>
  !hasNewer && (deletedAt === null || Date.now() - deletedAt < STALE_LISTS_MS);

const draftless = (queryClient: QueryClient, account: string) => {
  const hidden = hiddenDrafts(queryClient);

  return new Set(
    [...hidden.values()].flatMap((each) =>
      each.account !== account ||
      each.conversation === null ||
      !isListed(each) ||
      each.conversation.messages
        .filter(isShown(hidden))
        .some(({ draft }) => draft)
        ? []
        : [each.conversation.id]
    )
  );
};

/** As `withoutHidden`, for a list of `folder`: a conversation left without a draft loses its mark, or its place. */
export const listWithoutHidden = (
  queryClient: QueryClient,
  { account, folder }: { readonly account: string; readonly folder: string },
  shown: ConversationList
) => {
  const original = lists.of(shown);
  const left = draftless(queryClient, account);

  if (
    isApart(folder) ||
    !original.conversations.some(({ id }) => left.has(id))
  ) {
    return original;
  }

  return lists.keep(
    ConversationList.make(
      Struct.assign(original, {
        conversations: original.conversations.flatMap((conversation) => {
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
    ),
    original
  );
};

export const pagesWithoutHidden = (
  queryClient: QueryClient,
  of: Parameters<typeof listWithoutHidden>[1],
  shown: Pages
) =>
  ({
    ...shown,
    pages: shown.pages.map((list) => listWithoutHidden(queryClient, of, list)),
  }) satisfies Pages;

/** As `withoutHidden`, for the count of Drafts, which Gmail answers without a draft as soon as it is deleted. */
export const foldersWithoutHidden = (
  queryClient: QueryClient,
  account: string,
  shown: readonly Folder[]
) => {
  const waiting = [...hiddenDrafts(queryClient).values()].filter(
    (each) => each.account === account && each.deletedAt === null
  ).length;

  return shown.map((folder) => {
    const original = folders.of(folder);

    return original.id !== "drafts" || waiting === 0
      ? original
      : folders.keep(
          Folder.make(
            Struct.assign(original, {
              total: Math.max(0, original.total - waiting),
            })
          ),
          original
        );
  });
};
