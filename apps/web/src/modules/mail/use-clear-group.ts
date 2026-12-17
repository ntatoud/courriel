import { useQueryClient } from "@tanstack/react-query";
import { Array as Arr } from "effect";
import { useState } from "react";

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

/** Archives or marks as read all that a category holds in the inbox: Gmail names every conversation first, so that the count shown is the one changed. */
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
    known: readonly ConversationSummary[]
  ) => Promise<void>;
}) => {
  const account = useAccount();
  const queryClient = useQueryClient();
  const grouped = useGrouped();
  const confirm = useConfirm<null>();
  const [asked, setAsked] = useState({ count: 0, name: "" });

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

    const ids = conversations.flatMap(({ id, unread }) =>
      act === "archive" || unread ? [id] : []
    );

    const count = ids.length;

    if (!Arr.isArrayNonEmpty(ids)) {
      await queryClient.invalidateQueries({
        queryKey: conversationsKey(account, "inbox"),
      });

      return;
    }

    setAsked({ count, name });

    if (act === "archive" && !(await confirm(null))) {
      return;
    }

    const changesOf = (action: Change["action"]) =>
      Arr.chunksOf(ids, MAX_CONVERSATIONS).map((chunk) => ({
        action,
        folder,
        ids: chunk,
      }));

    const known = knownConversations(queryClient, account, ids);

    showGroup(queryClient, account, category, act);
    offerUndo(
      act === "archive"
        ? m.mail_group_archived({ count, name })
        : m.mail_group_marked_read({ count, name }),
      changesOf(ACTIONS[act].back),
      known
    );
    await send(changesOf(ACTIONS[act].go), known);
  };

  return { asked, clearGroup, confirm };
};
