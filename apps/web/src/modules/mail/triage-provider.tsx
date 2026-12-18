import { useQueryClient } from "@tanstack/react-query";
import { Effect, Match } from "effect";
import { constVoid } from "effect/Function";
import { useRef, useState } from "react";
import type { ReactNode } from "react";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";
import { useConfirm } from "@courriel/ui/alert-dialog";
import { toast } from "@courriel/ui/toast";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { ConfirmDialog } from "#/modules/app/confirm-dialog.tsx";
import { toastUndo } from "#/modules/app/undo-toast.tsx";
import { FilterDialog } from "#/modules/filters/filter-dialog.tsx";
import { ArchiveGroupDialog } from "#/modules/mail/archive-group-dialog.tsx";
import { folderName } from "#/modules/mail/folder-look.tsx";
import { changeFor } from "#/modules/mail/mail-act.ts";
import type { Act, Change, Target } from "#/modules/mail/mail-act.ts";
import { knownConversations } from "#/modules/mail/mail-cache.ts";
import { countedAfter } from "#/modules/mail/mail-change.ts";
import { TriageContext } from "#/modules/mail/triage-context.ts";
import { UnsubscribeDialog } from "#/modules/mail/unsubscribe-dialog.tsx";
import { useClearGroup } from "#/modules/mail/use-clear-group.ts";
import { useLeaveOpen } from "#/modules/mail/use-leave-open.ts";
import { useSendChanges } from "#/modules/mail/use-send-changes.ts";
import { useUnsubscribe } from "#/modules/mail/use-unsubscribe.ts";
import { useOffline } from "#/modules/offline/connection.ts";

const saidOf = (act: Act) =>
  Match.valueTags(act, {
    Archive: m.mail_archived,
    Delete: m.mail_deleted,
    Label: () => null,
    MarkRead: () => null,
    Move: ({ to }) => m.mail_moved({ name: folderName(to) }),
    Spam: m.mail_spammed,
    Star: () => null,
    Trash: m.mail_trashed,
  });

const NOTHING: ReadonlySet<string> = new Set();

interface Undone {
  readonly known: readonly ConversationSummary[];
  readonly undo: readonly Change[];
}

interface UndoneTogether {
  readonly id: string;
  readonly undos: readonly Undone[];
}

const NO_GROUP: UndoneTogether = { id: "", undos: [] };

const isShown = (id: string) => toast.toasts().some((each) => each.id === id);

export const TriageProvider = ({
  children,
  folder,
  openId,
  query,
}: {
  readonly children: ReactNode;
  readonly folder: string;
  readonly openId: string | null;
  readonly query: string;
}) => {
  const account = useAccount();
  const queryClient = useQueryClient();
  const leaveOpen = useLeaveOpen(folder, query, openId);
  const isOffline = useOffline();
  const confirmDelete = useConfirm<null>();
  const sendChanges = useSendChanges(account);
  const list = `${folder} ${query}`;
  const [selection, setSelection] = useState({ ids: NOTHING, list });
  const selected = selection.list === list ? selection.ids : NOTHING;
  const [filtered, setFiltered] = useState({ from: "", isOpen: false });
  const lastUndo = useRef(constVoid);
  const grouped = useRef(NO_GROUP);

  const send = async (...sent: Parameters<typeof sendChanges>) => {
    if (!(await sendChanges(...sent))) {
      toast.error(m.mail_change_failed());
    }
  };

  const announce = (
    said: string | null,
    undo: readonly Change[],
    known: readonly ConversationSummary[]
  ) => {
    if (said === null) {
      return;
    }

    if (undo.length === 0) {
      toast(said);

      return;
    }

    const earlier = isShown(grouped.current.id) ? grouped.current.undos : [];
    const undos = [{ known, undo }, ...earlier];

    const takeBack = () => {
      lastUndo.current = constVoid;
      grouped.current = NO_GROUP;
      toast.dismiss(shown);
      void Effect.runPromise(
        Effect.forEach(
          undos,
          (each) =>
            Effect.promise(async () => {
              await send(each.undo, () => each.known);
            }),
          { discard: true }
        )
      );
    };

    const shown =
      earlier.length === 0
        ? toastUndo(said, takeBack)
        : toastUndo(m.mail_changes_grouped({ count: undos.length }), takeBack, {
            description: said,
            id: grouped.current.id,
          });

    grouped.current = { id: shown, undos };
    lastUndo.current = takeBack;
  };

  const { clearGroup, confirm: confirmArchive } = useClearGroup({
    isOffline,
    offerUndo: announce,
    query,
    send,
  });

  const { confirm: confirmUnsubscribe, unsubscribe } = useUnsubscribe({
    folder,
    isOffline,
  });

  const run = async (
    asked: Act,
    targets: readonly Target[],
    { isOnSelection }: { readonly isOnSelection: boolean }
  ) => {
    if (isOffline || targets.length === 0) {
      return;
    }

    if (asked._tag === "Delete" && !(await confirmDelete(null))) {
      return;
    }

    const { change, undo } = changeFor(asked, folder, targets);
    const known = knownConversations(queryClient, account, change.ids);

    if (isOnSelection) {
      setSelection({ ids: NOTHING, list });
    }

    await leaveOpen(asked, change, targets);
    announce(saidOf(asked), undo, countedAfter(known, change));
    await send([change], () =>
      knownConversations(queryClient, account, change.ids)
    );
  };

  return (
    <TriageContext
      value={{
        act: async (asked, targets) => {
          await run(asked, targets, { isOnSelection: true });
        },
        clearGroup,
        filterFrom: (from) => {
          setFiltered({ from, isOpen: true });
        },
        folder,
        isOffline,
        query,
        readOpened: async (target) => {
          await run({ _tag: "MarkRead", read: true }, [target], {
            isOnSelection: false,
          });
        },
        select: (ids) => {
          setSelection({ ids: new Set(ids), list });
        },
        selected,
        undoLast: () => {
          lastUndo.current();
        },
        unsubscribe,
      }}
    >
      {children}
      <ConfirmDialog
        action={m.mail_delete()}
        confirm={confirmDelete}
        description={m.mail_delete_description()}
        title={m.mail_delete_title()}
      />
      <ArchiveGroupDialog confirm={confirmArchive} />
      <UnsubscribeDialog confirm={confirmUnsubscribe} />
      <FilterDialog
        filter={null}
        from={filtered.from}
        isOpen={filtered.isOpen}
        onClose={() => {
          setFiltered({ from: filtered.from, isOpen: false });
        }}
      />
    </TriageContext>
  );
};
