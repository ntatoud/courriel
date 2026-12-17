import { useQueryClient } from "@tanstack/react-query";
import { Effect } from "effect";

import { useMutation } from "@courriel/effect-query/use-mutation";
import { m } from "@courriel/i18n/messages";
import { toast } from "@courriel/ui/toast";

import { api } from "#/lib/api.ts";
import type { Draft } from "#/modules/compose/draft.ts";
import { forgetKept } from "#/modules/compose/kept-draft.ts";
import { outgoingOf } from "#/modules/compose/outgoing.ts";
import {
  markDeleted,
  hideDraft,
  markNewerDraft,
  revealDraft,
} from "#/modules/mail/draft-cache.ts";
import { refreshMail } from "#/modules/mail/mail-queries.ts";

/** Hands messages over to the account of Gmail each is written in; `reopen` gives back one it did not take. */
export const useOutbox = (reopen: (draft: Draft) => void) => {
  const queryClient = useQueryClient();
  const { mutate: send } = useMutation(api.mail.send.mutationOptions());
  const { mutate: save } = useMutation(api.mail.saveDraft.mutationOptions());

  const { mutate: discard } = useMutation(
    api.mail.discardDraft.mutationOptions()
  );

  const show = async (
    said: string,
    { account }: Draft,
    isLast: () => boolean
  ) => {
    toast.success(said);

    if (isLast()) {
      forgetKept(account);
    }

    await refreshMail(queryClient, account);
  };

  const giveBack = (draft: Draft, said: string) => {
    reopen(draft);
    toast.error(said);
  };

  return {
    discard: async (draft: Draft) => {
      const { account, replaces: messageId } = draft;

      if (messageId === null) {
        return;
      }

      await Effect.runPromise(
        discard({ payload: { messageId }, query: { account } }).pipe(
          Effect.match({
            onFailure: () => {
              revealDraft(queryClient, draft);
              toast.error(m.compose_discard_failed());
            },
            onSuccess: () => {
              markDeleted(queryClient, draft);
            },
          })
        )
      );
      await refreshMail(queryClient, account);
    },
    hide: (draft: Draft) => {
      hideDraft(queryClient, draft);
    },
    reveal: (draft: Draft) => {
      revealDraft(queryClient, draft);
      void refreshMail(queryClient, draft.account);
    },
    save: async (draft: Draft, isLast: () => boolean) => {
      const payload = await outgoingOf(draft);

      const isSaved = await Effect.runPromise(
        save({ payload, query: { account: draft.account } }).pipe(
          Effect.match({ onFailure: () => false, onSuccess: () => true })
        )
      );

      if (isSaved) {
        markNewerDraft(queryClient, draft);
        await show(m.compose_saved(), draft, isLast);
      } else {
        giveBack(draft, m.compose_save_failed());
      }
    },
    send: async (draft: Draft, isLast: () => boolean) => {
      const payload = await outgoingOf(draft);

      const refusal = await Effect.runPromise(
        send({ payload, query: { account: draft.account } }).pipe(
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
        await show(m.compose_sent(), draft, isLast);
      } else {
        giveBack(draft, refusal);
      }
    },
  };
};
