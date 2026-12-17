import { useQueryClient } from "@tanstack/react-query";
import { Effect } from "effect";

import { useMutation } from "@courriel/effect-query/use-mutation";
import { m } from "@courriel/i18n/messages";
import { toast } from "@courriel/ui/toast";

import { api } from "#/lib/api.ts";
import type { Draft } from "#/modules/compose/draft.ts";
import { forgetKept } from "#/modules/compose/kept-draft.ts";
import { outgoingOf } from "#/modules/compose/outgoing.ts";

const CHANGED = [
  api.mail.conversations.key({ type: "query" }),
  api.mail.conversation.key({ type: "query" }),
  api.mail.folders.key({ type: "query" }),
];

/** Hands messages over to Gmail; `reopen` gives back one it did not take. */
export const useOutbox = (reopen: (draft: Draft) => void) => {
  const queryClient = useQueryClient();
  const { mutate: send } = useMutation(api.mail.send.mutationOptions());
  const { mutate: save } = useMutation(api.mail.saveDraft.mutationOptions());

  const { mutate: discard } = useMutation(
    api.mail.discardDraft.mutationOptions()
  );

  const show = async (said: string, isLast: () => boolean) => {
    toast.success(said);

    if (isLast()) {
      forgetKept();
    }

    await Promise.all(
      CHANGED.map(async (queryKey) => {
        await queryClient.invalidateQueries({ queryKey });
      })
    );
  };

  const giveBack = (draft: Draft, said: string) => {
    reopen(draft);
    toast.error(said);
  };

  return {
    discard: async (draft: Draft) => {
      const { replaces: messageId } = draft;

      if (messageId === null) {
        return;
      }

      await Effect.runPromise(
        discard({ payload: { messageId } }).pipe(
          Effect.match({
            onFailure: () => {
              toast.error(m.compose_discard_failed());
            },
            onSuccess: () => null,
          })
        )
      );
      await Promise.all(
        CHANGED.map(async (queryKey) => {
          await queryClient.invalidateQueries({ queryKey });
        })
      );
    },
    save: async (draft: Draft, isLast: () => boolean) => {
      const payload = await outgoingOf(draft);

      const isSaved = await Effect.runPromise(
        save({ payload }).pipe(
          Effect.match({ onFailure: () => false, onSuccess: () => true })
        )
      );

      if (isSaved) {
        await show(m.compose_saved(), isLast);
      } else {
        giveBack(draft, m.compose_save_failed());
      }
    },
    send: async (draft: Draft, isLast: () => boolean) => {
      const payload = await outgoingOf(draft);

      const refusal = await Effect.runPromise(
        send({ payload }).pipe(
          Effect.match({
            onFailure: ({ _tag }) =>
              _tag === "MessageRefused"
                ? m.compose_refused()
                : m.compose_send_failed(),
            onSuccess: () => null,
          })
        )
      );

      if (refusal === null) {
        await show(m.compose_sent(), isLast);
      } else {
        giveBack(draft, refusal);
      }
    },
  };
};
