import { useQueryClient } from "@tanstack/react-query";
import { Array as Arr } from "effect";
import { useRef, useState } from "react";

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

/** What the question shows while Gmail names what the Trash holds: `null` while it counts, `"failed"` when it could not. */
export type TrashCount = number | "failed" | null;

/**
 * Deletes for good every message of the Trash. The question opens at once and shows the count once Gmail has named
 * every message, which takes a while in a full Trash: only those go, none that lands meanwhile.
 */
export const useEmptyTrash = () => {
  const account = useAccount();
  const queryClient = useQueryClient();
  const isOffline = useOffline();
  const confirm = useConfirm<null>();
  const send = useSendChanges(account);
  const [count, setCount] = useState<TrashCount>(null);
  const asked = useRef(0);

  const held = async () => {
    asked.current += 1;
    const ask = asked.current;

    const named = await api.mail.conversationIds
      .fetch({ query: { account, folder: TRASH, withoutUnread: "true" } })
      .catch(() => null);

    if (ask === asked.current) {
      setCount(named === null ? "failed" : named.length);
    }

    if (named?.length === 0) {
      await queryClient.invalidateQueries({
        queryKey: conversationsKey(account, TRASH),
      });
    }

    return named;
  };

  const emptyTrash = async () => {
    if (isOffline) {
      return;
    }

    setCount(null);

    const named = held();

    if (!(await confirm(null))) {
      return;
    }

    const conversations = await named;

    if (conversations === null || !Arr.isReadonlyArrayNonEmpty(conversations)) {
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
      toast(m.mail_trash_emptied({ count: conversations.length }));
    } else {
      toast.error(m.mail_trash_empty_failed());
    }
  };

  return { confirm, count, emptyTrash, isOffline };
};
