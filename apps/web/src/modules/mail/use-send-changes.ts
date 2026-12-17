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

/** Shows the changes at once, then has Gmail make them in `account`, one after the other; answers whether it made them all. */
export const useSendChanges = (account: string) => {
  const queryClient = useQueryClient();
  const scope = `mail ${account}`;
  const folders = foldersQuery(account).queryKey;

  const lists = [
    api.mail.conversations.key({
      input: { query: { account } },
      type: "query",
    }),
    folders,
  ];

  const { mutate } = useMutation(
    api.mail.changeConversations.mutationOptions({ scope: { id: scope } })
  );

  return async (
    changes: readonly Change[],
    known: readonly ConversationSummary[]
  ) => {
    await Promise.all(
      lists.map(async (queryKey) => {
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

    const isLast =
      queryClient.isMutating({
        mutationKey: api.mail.changeConversations.key(),
        predicate: ({ options }) => options.scope?.id === scope,
      }) === 0;

    if (isLast) {
      await Promise.all(
        (changes.every(({ action }) => isExact(action)) && isDone
          ? [folders]
          : lists
        ).map(async (queryKey) => {
          await queryClient.invalidateQueries({ queryKey });
        })
      );
    }

    return isDone;
  };
};
