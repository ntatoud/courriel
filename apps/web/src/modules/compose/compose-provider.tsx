import { useRouter, useSearch } from "@tanstack/react-router";
import { useRef, useState } from "react";
import type { ReactNode } from "react";

import { m } from "@courriel/i18n/messages";
import { Dialog } from "@courriel/ui/dialog";

import { ComposeContext } from "#/modules/compose/compose-context.ts";
import { Composer } from "#/modules/compose/composer.tsx";
import { isBlank } from "#/modules/compose/draft.ts";
import type { Draft } from "#/modules/compose/draft.ts";
import { forgetKept, keptDraft } from "#/modules/compose/kept-draft.ts";
import { signedHtml } from "#/modules/compose/signature.ts";
import { useLater } from "#/modules/compose/use-later.ts";
import { useLeaveDraft } from "#/modules/compose/use-leave-draft.ts";
import { useOutbox } from "#/modules/compose/use-outbox.ts";

interface Opened {
  readonly draft: Draft;
  readonly isKept: boolean;
}

/**
 * Where a message is written, over any page: one at a time. Whatever becomes of it, it is sent, kept among Gmail's
 * drafts, deleted with a moment to undo, or given back open. One given back while the settings are open waits for them to
 * close, or it would cover them.
 */
export const ComposeProvider = ({
  children,
}: {
  readonly children: ReactNode;
}) => {
  const [opened, setOpened] = useState<Opened | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const router = useRouter();
  const areSettingsOpen = useSearch({ strict: false }).settings !== undefined;
  const restored = useRef(new Set<string>());
  const current = useRef<Draft | null>(null);
  const later = useLater(current);

  if (isWaiting && !areSettingsOpen) {
    setIsWaiting(false);
  }

  const isShown = isOpen && !isWaiting;

  const isLastOf =
    ({ account }: Draft) =>
    () =>
      current.current?.account !== account;

  const open = ({ draft, isKept }: Opened) => {
    leave();
    current.current = draft;
    setOpened({ draft, isKept });
    // WARNING: a message given back late runs this from an old render: only the router knows whether the settings are open now.
    setIsWaiting(router.state.location.search.settings !== undefined);
    setIsOpen(true);
  };

  const close = () => {
    current.current = null;
    setIsOpen(false);
  };

  const leave = () => {
    const { current: draft } = current;

    if (draft === null) {
      return;
    }

    close();

    const isKept = opened?.isKept === true && draft === opened.draft;

    if (isKept || isBlank(draft)) {
      forgetKept(draft.account);
    } else {
      void outbox.save(draft, isLastOf(draft));
    }
  };

  const giveBack = (draft: Draft) => {
    open({ draft, isKept: false });
  };

  const outbox = useOutbox(giveBack);
  const leaveDraft = useLeaveDraft();

  const discard = (draft: Draft) => {
    if (draft.id === current.current?.id) {
      close();
      forgetKept(draft.account);
    }

    if (isBlank(draft) && draft.replaces === null) {
      return;
    }

    void leaveDraft(draft);
    outbox.hide(draft);

    later(m.compose_discarded(), {
      run: async () => {
        await outbox.discard(draft);
      },
      undo: () => {
        outbox.reveal(draft);
        giveBack(draft);
      },
    });
  };

  const send = (draft: Draft) => {
    close();
    later(m.compose_sending(), {
      run: async () => {
        await outbox.send(draft, isLastOf(draft));
      },
      undo: () => {
        giveBack(draft);
      },
    });
  };

  return (
    <ComposeContext
      value={{
        discard,
        restore: (account) => {
          const draft = restored.current.has(account)
            ? null
            : keptDraft(account);

          restored.current.add(account);

          if (draft === null) {
            return;
          }

          if (current.current === null) {
            giveBack(draft);
          } else {
            void outbox.save(draft, isLastOf(draft));
          }
        },
        write: (draft) => {
          const isNew = draft.replaces === null && draft.html === "";

          open({
            draft: isNew
              ? { ...draft, html: signedHtml(draft.account) }
              : draft,
            isKept: true,
          });
        },
      }}
    >
      {children}
      <Dialog
        modal={false}
        onOpenChange={(isAsked) => {
          if (!isAsked) {
            leave();
          }
        }}
        open={isShown}
      >
        {opened === null ? null : (
          <Composer
            initial={opened.draft}
            isOpen={isShown}
            key={opened.draft.id}
            onChange={(draft) => {
              current.current = draft;
            }}
            onClose={leave}
            onDiscard={discard}
            onSend={send}
          />
        )}
      </Dialog>
    </ComposeContext>
  );
};
