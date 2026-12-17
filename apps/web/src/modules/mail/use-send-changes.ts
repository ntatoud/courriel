import { useQueryClient } from "@tanstack/react-query";
import type { Query } from "@tanstack/react-query";
import { Effect } from "effect";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { useMutation } from "@courriel/effect-query/use-mutation";

import { api } from "#/lib/api.ts";
import type { Change } from "#/modules/mail/mail-act.ts";
import { showChange } from "#/modules/mail/mail-cache.ts";
import {
  accountConversationsKey,
  conversationsKey,
  foldersKey,
  isLoaded,
  isReadDue,
} from "#/modules/mail/mail-queries.ts";
import { holdChange } from "#/modules/mail/pending-changes.ts";

const isExact = ({ _tag }: Change["action"]) =>
  _tag === "MarkRead" || _tag === "Star";

// WARNING: TanStack Query forgets that a list is outdated once a change shows in it: the lists to read again are kept here.
const outdated = new WeakSet<Query>();

const isOutdated = (query: Query) => outdated.has(query);

/** Shows the changes at once, then has Gmail make them in `account`, one after the other; answers whether it made them all. `knownNow` is read once no change before is left to show: read earlier, the same change made twice would count twice. */
export const useSendChanges = (account: string) => {
  const queryClient = useQueryClient();
  const scope = `mail ${account}`;
  const folders = foldersKey(account);

  const conversations = accountConversationsKey(account);

  const listsWhere = (
    predicate: (query: Query) => boolean,
    queryKey = conversations
  ) => queryClient.getQueryCache().findAll({ predicate, queryKey });

  const keepOutdated = (...lists: Parameters<typeof listsWhere>) => {
    for (const list of listsWhere(...lists)) {
      outdated.add(list);
    }
  };

  const refreshOutdated = async () => {
    const lists = new Set(listsWhere(isOutdated));

    for (const list of lists) {
      outdated.delete(list);
    }

    await queryClient.invalidateQueries({
      predicate: (query) => lists.has(query),
      queryKey: conversations,
    });
  };

  const { mutate } = useMutation(
    api.mail.changeConversations.mutationOptions({ scope: { id: scope } })
  );

  return async (
    changes: readonly Change[],
    knownNow: () => readonly ConversationSummary[]
  ) => {
    keepOutdated(isReadDue);

    await Promise.all(
      [conversations, folders].map(async (queryKey) => {
        await queryClient.cancelQueries({ predicate: isLoaded, queryKey });
      })
    );

    const known = knownNow();

    const held = changes.map((change) => {
      showChange(queryClient, account, change, known);

      return holdChange(queryClient, account, change, known);
    });

    const done = await Promise.all(
      changes.map(async (payload, index) => {
        const isMade = await Effect.runPromise(
          mutate({ payload, query: { account } }).pipe(
            Effect.match({ onFailure: () => false, onSuccess: () => true })
          )
        );

        held[index]?.settle(isMade);

        return isMade;
      })
    );

    const isDone = !done.includes(false);

    if (!isDone || !changes.every(({ action }) => isExact(action))) {
      keepOutdated(isLoaded);
    } else if (changes.some(({ folder }) => folder !== "inbox")) {
      keepOutdated(isLoaded, conversationsKey(account, "inbox"));
    }

    const isLast =
      queryClient.isMutating({
        mutationKey: api.mail.changeConversations.key(),
        predicate: ({ options }) => options.scope?.id === scope,
      }) === 0;

    if (isLast) {
      await Promise.all([
        refreshOutdated(),
        queryClient.invalidateQueries({ queryKey: folders }),
      ]);
    }

    return isDone;
  };
};
