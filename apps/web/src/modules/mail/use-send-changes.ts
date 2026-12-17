import { useQueryClient } from "@tanstack/react-query";
import type { Query } from "@tanstack/react-query";
import { Effect } from "effect";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { useMutation } from "@courriel/effect-query/use-mutation";

import { api } from "#/lib/api.ts";
import type { Change } from "#/modules/mail/mail-act.ts";
import { showChange } from "#/modules/mail/mail-cache.ts";

const FOLDERS = api.mail.folders.key({ type: "query" });

const LISTS = [api.mail.conversations.key({ type: "query" }), FOLDERS];

const isExact = ({ _tag }: Change["action"]) =>
  _tag === "MarkRead" || _tag === "Star";

const isLoaded = ({ state }: Query) => state.data !== undefined;

/** Shows the changes at once, then has Gmail make them, one after the other; answers whether it made them all. */
export const useSendChanges = () => {
  const queryClient = useQueryClient();

  const { mutate } = useMutation(
    api.mail.changeConversations.mutationOptions({ scope: { id: "mail" } })
  );

  return async (
    changes: readonly Change[],
    known: readonly ConversationSummary[]
  ) => {
    await Promise.all(
      LISTS.map(async (queryKey) => {
        await queryClient.cancelQueries({ predicate: isLoaded, queryKey });
      })
    );

    for (const change of changes) {
      showChange(queryClient, change, known);
    }

    const done = await Promise.all(
      changes.map(
        async (payload) =>
          await Effect.runPromise(
            mutate({ payload }).pipe(
              Effect.match({ onFailure: () => false, onSuccess: () => true })
            )
          )
      )
    );

    const isDone = !done.includes(false);

    const isLast =
      queryClient.isMutating({
        mutationKey: api.mail.changeConversations.key(),
      }) === 0;

    if (isLast) {
      await Promise.all(
        (changes.every(({ action }) => isExact(action)) && isDone
          ? [FOLDERS]
          : LISTS
        ).map(async (queryKey) => {
          await queryClient.invalidateQueries({ queryKey });
        })
      );
    }

    return isDone;
  };
};
