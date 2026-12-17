import type { Query, QueryClient } from "@tanstack/react-query";

import type { Conversation } from "@courriel/contracts/mail/conversation";

import { api } from "#/lib/api.ts";
import {
  hiddenDrafts,
  placeOf,
  wholeConversation,
  withFewer,
} from "#/modules/mail/hidden-drafts.ts";
import type { DraftHome } from "#/modules/mail/hidden-drafts.ts";
import { conversationKey, redrawMail } from "#/modules/mail/redraw-mail.ts";

interface Discarded {
  readonly account: string;
  readonly home: typeof DraftHome.Type | null;
  readonly replaces: string | null;
}

/** The conversation the draft is in, as this device shows it; `null` when it has not read it. */
export const conversationOf = (
  queryClient: QueryClient,
  { account, replaces }: Pick<Discarded, "account" | "replaces">
) =>
  replaces === null
    ? null
    : (queryClient
        .getQueriesData<Conversation>({ queryKey: conversationKey(account) })
        .flatMap(([, shown]) => shown ?? [])
        .find(({ messages }) =>
          messages.some(({ messageId }) => messageId === replaces)
        ) ?? null);

const isReadAgain = ({ state }: Query) =>
  state.data !== undefined && state.fetchStatus !== "idle";

// WARNING: a list being read keeps the pages it had when it started, and writes them back over what is drawn meanwhile.
const redrawListsAnew = (queryClient: QueryClient, account: string) => {
  const reads = new Set(
    queryClient.getQueryCache().findAll({
      predicate: isReadAgain,
      queryKey: api.mail.conversations.key({
        input: { query: { account } },
        type: "query",
      }),
    })
  );

  const predicate = (query: Query) => reads.has(query);

  void queryClient.cancelQueries({ predicate });
  redrawMail(queryClient, account);
  void queryClient.invalidateQueries({ predicate });
};

export const hideDraft = (queryClient: QueryClient, draft: Discarded) => {
  const { account, home, replaces } = draft;

  if (replaces === null) {
    return;
  }

  const shown = conversationOf(queryClient, draft);

  hiddenDrafts(queryClient).set(replaces, {
    account,
    conversation: shown === null ? home : wholeConversation(shown),
    deletedAt: null,
    hasNewer: false,
    place: placeOf(home?.folder ?? "drafts"),
  });
  redrawListsAnew(queryClient, account);
};

export const revealDraft = (
  queryClient: QueryClient,
  { account, replaces }: Discarded
) => {
  if (replaces !== null && hiddenDrafts(queryClient).delete(replaces)) {
    redrawMail(queryClient, account);
  }
};

/** Keeps a hidden draft hidden now that Gmail deleted it, and out of what is drawn again later. */
export const markDeleted = (
  queryClient: QueryClient,
  { account, replaces }: Discarded
) => {
  const hidden = hiddenDrafts(queryClient);
  const draft = replaces === null ? undefined : hidden.get(replaces);

  if (replaces !== null && draft !== undefined) {
    hidden.set(replaces, { ...draft, deletedAt: Date.now() });
    redrawMail(queryClient, account, {
      folder: (folder) =>
        folder.id === draft.place ? withFewer(folder, 1) : folder,
    });
  }
};

export const markNewerDraft = (
  queryClient: QueryClient,
  { inReplyTo }: { readonly inReplyTo: string | null }
) => {
  const hidden = hiddenDrafts(queryClient);

  for (const [messageId, draft] of hidden) {
    const isBeside =
      inReplyTo !== null &&
      draft.conversation?.messages.some((each) => each.messageId === inReplyTo);

    if (isBeside === true) {
      hidden.set(messageId, { ...draft, hasNewer: true });
    }
  }
};
