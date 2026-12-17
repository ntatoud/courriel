import { HotkeysProvider } from "@tanstack/react-hotkeys";
import { useQuery } from "@tanstack/react-query";
import { Suspense, useId, useState } from "react";

import { m } from "@courriel/i18n/messages";
import {
  DockedDialogContent,
  DockedDialogHeader,
} from "@courriel/ui/docked-dialog";

import { accountsQuery } from "#/modules/accounts/accounts-query.ts";
import { AttachedFiles } from "#/modules/compose/attached-files.tsx";
import { ComposerActions } from "#/modules/compose/composer-actions.tsx";
import { ComposerFields } from "#/modules/compose/composer-fields.tsx";
import { ComposerKeys } from "#/modules/compose/composer-keys.tsx";
import { filesOf } from "#/modules/compose/draft.ts";
import type { Draft } from "#/modules/compose/draft.ts";
import { keepDraft } from "#/modules/compose/kept-draft.ts";
import { LazyEditor } from "#/modules/compose/lazy-editor.ts";
import { QuotedText } from "#/modules/compose/quoted-text.tsx";
import { refusalOf, tooHeavy } from "#/modules/compose/sendable.ts";
import { useOffline } from "#/modules/offline/connection.ts";

/**
 * A message being written: beside the mail on a wide screen, so that it stays in sight, over the whole of a phone. It
 * holds the keyboard only while the focus is in it, so that a letter typed there never sorts the mail behind.
 */
export const Composer = ({
  initial,
  isOpen,
  onChange,
  onClose,
  onDiscard,
  onSend,
}: {
  readonly initial: Draft;
  readonly isOpen: boolean;
  readonly onChange: (draft: Draft) => void;
  readonly onClose: () => void;
  readonly onDiscard: (draft: Draft) => void;
  readonly onSend: (draft: Draft) => void;
}) => {
  const [draft, setDraft] = useState(initial);
  const [isInside, setIsInside] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const isOffline = useOffline();
  const { data: accounts = [] } = useQuery(accountsQuery());
  const holdsKeys = isInside && isOpen;
  const isAnswer = initial.to.length > 0;
  const scope = useId();

  const change = (changes: Partial<Draft>) => {
    const next = { ...draft, ...changes };
    setDraft(next);
    onChange(next);
    setRefusal(keepDraft(next) ? null : m.compose_not_kept());
  };

  const attach = (added: readonly File[]) => {
    const files = [...draft.files, ...filesOf(added)];

    if (tooHeavy({ ...draft, files })) {
      setRefusal(m.compose_too_heavy());
    } else {
      change({ files });
    }
  };

  const send = () => {
    const reason = isOffline ? m.compose_offline() : refusalOf(draft);
    setRefusal(reason);

    if (reason === null) {
      onSend(draft);
    }
  };

  return (
    <HotkeysProvider exclusive={holdsKeys} scope={scope}>
      <DockedDialogContent
        initialFocus={isAnswer ? "[role=textbox]" : "input"}
        onBlur={({ currentTarget, relatedTarget }) => {
          setIsInside(currentTarget.contains(relatedTarget));
        }}
        onDragOver={(event) => {
          event.preventDefault();
        }}
        onDrop={(event) => {
          event.preventDefault();
          attach([...event.dataTransfer.files]);
        }}
        onFocus={() => {
          setIsInside(true);
        }}
      >
        <ComposerKeys isInside={holdsKeys} onSend={send} />
        <DockedDialogHeader closeLabel={m.compose_close()}>
          {draft.subject.trim() || m.compose_title()}
        </DockedDialogHeader>
        <ComposerFields
          draft={draft}
          hasSender={accounts.length > 1}
          onChange={change}
        />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-3">
          <Suspense fallback={<div className="min-h-32 flex-1" />}>
            <LazyEditor
              hasFocus={isAnswer}
              html={initial.html}
              onChange={(html) => {
                change({ html });
              }}
              onFiles={attach}
              onLeave={onClose}
            />
          </Suspense>
          <QuotedText
            isShownAtFirst={!isAnswer}
            onRemove={() => {
              change({ quote: "" });
            }}
            quote={draft.quote}
          />
          <AttachedFiles draft={draft} onChange={change} />
        </div>
        {refusal === null ? null : (
          <p
            className="text-destructive border-t px-4 py-2 text-sm"
            role="alert"
          >
            {refusal}
          </p>
        )}
        <ComposerActions
          isOffline={isOffline}
          onAttach={attach}
          onDiscard={() => {
            onDiscard(draft);
          }}
          onSend={send}
        />
      </DockedDialogContent>
    </HotkeysProvider>
  );
};
