import { useQueryClient } from "@tanstack/react-query";
import type { Query } from "@tanstack/react-query";
import { Effect } from "effect";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { useMutation } from "@courriel/effect-query/use-mutation";

import { api } from "#/lib/api.ts";
import type { Change } from "#/modules/mail/mail-act.ts";
import { showChange } from "#/modules/mail/mail-cache.ts";
import { foldersQuery } from "#/modules/mail/mail-queries.ts";

const isExact = ({ _tag }: Change["action"]) =>
  _tag === "MarkRead" || _tag === "Star";

const isLoaded = ({ state }: Query) => state.data !== undefined;

const isReadDue = (query: Query) =>
  isLoaded(query) &&
  (query.state.isInvalidated || query.state.fetchStatus !== "idle");

// WARNING: TanStack Query forgets that a list is outdated once a change shows in it: the lists to read again are kept here.
const outdated = new WeakSet<Query>();

const isOutdated = (query: Query) => outdated.has(query);

/** Shows the changes at once, then has Gmail make them in `account`, one after the other; answers whether it made them all. */
export const useSendChanges = (account: string) => {
  const queryClient = useQueryClient();
  const scope = `mail ${account}`;
  const folders = foldersQuery(account).queryKey;

  const conversations = api.mail.conversations.key({
    input: { query: { account } },
    type: "query",
  });

  const listsWhere = (predicate: (query: Query) => boolean) =>
    queryClient.getQueryCache().findAll({ predicate, queryKey: conversations });

  const keepOutdated = (predicate: (query: Query) => boolean) => {
    for (const list of listsWhere(predicate)) {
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
    known: readonly ConversationSummary[]
  ) => {
    keepOutdated(isReadDue);

    await Promise.all(
      [conversations, folders].map(async (queryKey) => {
        await queryClient.cancelQueries({ predicate: isLoaded, queryKey });
      })
    );

    for (const change of changes) {
      showChange(queryClient, account, change, known);
    }

    const done = await Promise.all(
      changes.map(
        async (payload) =>
          await Effect.runPromise(
            mutate({ payload, query: { account } }).pipe(
              Effect.match({ onFailure: () => false, onSuccess: () => true })
            )
          )
      )
    );

    const isDone = !done.includes(false);

    if (!isDone || !changes.every(({ action }) => isExact(action))) {
      keepOutdated(isLoaded);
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
