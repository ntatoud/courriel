import type { QueryClient } from "@tanstack/react-query";

import type { Conversation } from "@courriel/contracts/mail/conversation";

import {
  hiddenDrafts,
  wholeConversation,
} from "#/modules/mail/hidden-drafts.ts";
import { conversationKey, redrawMail } from "#/modules/mail/redraw-mail.ts";

interface Discarded {
  readonly account: string;
  readonly replaces: string | null;
}

/** The conversation the draft is in, as this device shows it; `null` when it has not read it. */
export const conversationOf = (
  queryClient: QueryClient,
  { account, replaces }: Discarded
) =>
  queryClient
    .getQueriesData<Conversation>({ queryKey: conversationKey(account) })
    .flatMap(([, shown]) => shown ?? [])
    .find(({ messages }) =>
      messages.some(({ messageId }) => messageId === replaces)
    ) ?? null;

export const hideDraft = (queryClient: QueryClient, draft: Discarded) => {
  const { account, replaces } = draft;

  if (replaces === null) {
    return;
  }

  const shown = conversationOf(queryClient, draft);

  hiddenDrafts(queryClient).set(replaces, {
    account,
    conversation: shown && wholeConversation(shown),
    deletedAt: null,
    hasNewer: false,
  });
  redrawMail(queryClient, account);
};

export const revealDraft = (
  queryClient: QueryClient,
  { account, replaces }: Discarded
) => {
  if (replaces !== null && hiddenDrafts(queryClient).delete(replaces)) {
    redrawMail(queryClient, account);
  }
};

/** Keeps a hidden draft hidden now that Gmail deleted it. */
export const markDeleted = (
  queryClient: QueryClient,
  { replaces }: Discarded
) => {
  const hidden = hiddenDrafts(queryClient);
  const draft = replaces === null ? undefined : hidden.get(replaces);

  if (replaces !== null && draft !== undefined) {
    hidden.set(replaces, { ...draft, deletedAt: Date.now() });
  }
};

export const listDraft = (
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
