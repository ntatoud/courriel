import { useQueryClient } from "@tanstack/react-query";
import { Array as Arr } from "effect";
import { useState } from "react";

import { MAX_CONVERSATIONS } from "@courriel/contracts/mail/conversation-change";
import { m } from "@courriel/i18n/messages";
import { useConfirm } from "@courriel/ui/alert-dialog";
import { toast } from "@courriel/ui/toast";

import { api } from "#/lib/api.ts";
import { useAccount } from "#/modules/accounts/account-context.ts";
import { knownConversations } from "#/modules/mail/mail-cache.ts";
import { conversationsKey } from "#/modules/mail/mail-queries.ts";
import { useSendChanges } from "#/modules/mail/use-send-changes.ts";
import { useOffline } from "#/modules/offline/connection.ts";

const TRASH = "trash";

/** Deletes for good every message of the Trash: Gmail names them first, which takes a while in a full Trash (`isCounting`), so that the count asked about is the one deleted, and none that lands meanwhile goes with them. */
export const useEmptyTrash = () => {
  const account = useAccount();
  const queryClient = useQueryClient();
  const isOffline = useOffline();
  const confirm = useConfirm<number>();
  const send = useSendChanges(account);
  const [isCounting, setIsCounting] = useState(false);

  const held = async () => {
    setIsCounting(true);

    const named = await api.mail.conversationIds
      .fetch({ query: { account, folder: TRASH } })
      .catch(() => null);

    setIsCounting(false);

    return named;
  };

  const emptyTrash = async () => {
    if (isOffline || isCounting) {
      return;
    }

    const conversations = await held();

    if (conversations === null) {
      toast.error(m.mail_trash_empty_failed());

      return;
    }

    const count = conversations.length;

    if (!Arr.isReadonlyArrayNonEmpty(conversations)) {
      await queryClient.invalidateQueries({
        queryKey: conversationsKey(account, TRASH),
      });

      return;
    }

    if (!(await confirm(count))) {
      return;
    }

    const changes = Arr.chunksOf(conversations, MAX_CONVERSATIONS).map(
      (chunk) => ({
        action: { _tag: "Delete" } as const,
        folder: TRASH,
        ids: chunk.map(({ id }) => id),
        messages: chunk.flatMap(({ messages }) => messages),
      })
    );

    const isDone = await send(changes, () =>
      knownConversations(
        queryClient,
        account,
        conversations.map(({ id }) => id)
      )
    );

    if (isDone) {
      toast(m.mail_trash_emptied({ count }));
    } else {
      toast.error(m.mail_trash_empty_failed());
    }
  };

  return { confirm, emptyTrash, isCounting, isOffline };
};
