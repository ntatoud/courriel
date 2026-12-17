import { useQueryClient } from "@tanstack/react-query";
import { Array as Arr } from "effect";

import { categoryFolder } from "@courriel/contracts/mail/category";
import type { Category } from "@courriel/contracts/mail/category";
import { MAX_CONVERSATIONS } from "@courriel/contracts/mail/conversation-change";
import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";
import { useConfirm } from "@courriel/ui/alert-dialog";
import { toast } from "@courriel/ui/toast";

import { api } from "#/lib/api.ts";
import { useAccount } from "#/modules/accounts/account-context.ts";
import { folderName } from "#/modules/mail/folder-look.tsx";
import type { Change, GroupAct } from "#/modules/mail/mail-act.ts";
import { knownConversations, showGroup } from "#/modules/mail/mail-cache.ts";
import { countedAfter } from "#/modules/mail/mail-change.ts";
import { conversationsKey, listingOf } from "#/modules/mail/mail-queries.ts";
import { useGrouped } from "#/modules/preferences/use-grouped.ts";

const ACTIONS = {
  archive: {
    back: { _tag: "File", add: ["inbox"], remove: [] },
    go: { _tag: "File", add: [], remove: ["inbox"] },
  },
  read: {
    back: { _tag: "MarkRead", read: false },
    go: { _tag: "MarkRead", read: true },
  },
} as const satisfies Readonly<
  Record<
    GroupAct,
    { readonly back: Change["action"]; readonly go: Change["action"] }
  >
>;

export interface HeldGroup {
  readonly count: number;
  readonly name: string;
}

/** Archives or marks as read all that a category holds in the inbox: Gmail names every message first, so that the count shown is the one changed, and what comes back is what went. */
export const useClearGroup = ({
  isOffline,
  offerUndo,
  query,
  send,
}: {
  readonly isOffline: boolean;
  readonly offerUndo: (
    said: string,
    undo: readonly Change[],
    known: readonly ConversationSummary[]
  ) => void;
  readonly query: string;
  readonly send: (
    changes: readonly Change[],
    knownNow: () => readonly ConversationSummary[]
  ) => Promise<void>;
}) => {
  const account = useAccount();
  const queryClient = useQueryClient();
  const grouped = useGrouped();
  const confirm = useConfirm<HeldGroup>();

  const held = async (folder: string) => {
    try {
      return await api.mail.conversationIds.fetch({
        query: listingOf(account, folder, query, grouped),
      });
    } catch {
      return null;
    }
  };

  const clearGroup = async (category: Category, act: GroupAct) => {
    if (isOffline) {
      return;
    }

    const folder = categoryFolder(category);
    const name = folderName(folder);
    const conversations = await held(folder);

    if (conversations === null) {
      toast.error(m.mail_group_failed({ name }));

      return;
    }

    const asked = conversations.flatMap(({ id, messages, unread }) => {
      const named = act === "archive" ? messages : unread;

      return named.length > 0 ? [{ id, messages: named }] : [];
    });

    const count = asked.length;

    if (!Arr.isArrayNonEmpty(asked)) {
      await queryClient.invalidateQueries({
        queryKey: conversationsKey(account, "inbox"),
      });

      return;
    }

    if (act === "archive" && !(await confirm({ count, name }))) {
      return;
    }

    const changesOf = (action: Change["action"]) =>
      Arr.chunksOf(asked, MAX_CONVERSATIONS).map((chunk) => ({
        action,
        folder,
        ids: chunk.map(({ id }) => id),
        messages: chunk.flatMap(({ messages }) => messages),
      }));

    const known = knownConversations(
      queryClient,
      account,
      asked.map(({ id }) => id)
    );

    showGroup(queryClient, { account, act, category, query });
    offerUndo(
      act === "archive"
        ? m.mail_group_archived({ count, name })
        : m.mail_group_marked_read({ count, name }),
      changesOf(ACTIONS[act].back),
      countedAfter(known, { action: ACTIONS[act].go, folder })
    );
    await send(changesOf(ACTIONS[act].go), () => known);
  };

  return { clearGroup, confirm };
};
