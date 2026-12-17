import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import type { Draft } from "#/modules/compose/draft.ts";
import { RecipientsField } from "#/modules/compose/recipients-field.tsx";

/** Who the message goes to and what it is about; the copies show once asked for, or filled. */
export const ComposerFields = ({
  draft,
  hasSender,
  onChange,
}: {
  readonly draft: Draft;
  readonly hasSender: boolean;
  readonly onChange: (changes: Partial<Draft>) => void;
}) => {
  const { account, bcc, cc, subject, to } = draft;
  const [hasCopies, setHasCopies] = useState(cc.length + bcc.length > 0);

  return (
    <div className="shrink-0 px-4 text-sm">
      {hasSender ? (
        <p className="flex h-11 items-center gap-2 border-b">
          <span className="text-muted-foreground w-10 shrink-0">
            {m.compose_from()}
          </span>
          <span className="min-w-0 truncate">{account}</span>
        </p>
      ) : null}
      <RecipientsField
        aside={
          hasCopies ? null : (
            <Button
              onClick={() => {
                setHasCopies(true);
              }}
              size="xs"
              variant="ghost"
            >
              {m.compose_copies()}
            </Button>
          )
        }
        hasFocus={to.length === 0}
        account={account}
        label={m.compose_to()}
        onChange={(people) => {
          onChange({ to: people });
        }}
        people={to}
      />
      {hasCopies ? (
        <>
          <RecipientsField
            account={account}
            label={m.compose_cc()}
            onChange={(people) => {
              onChange({ cc: people });
            }}
            people={cc}
          />
          <RecipientsField
            account={account}
            label={m.compose_bcc()}
            onChange={(people) => {
              onChange({ bcc: people });
            }}
            people={bcc}
          />
        </>
      ) : null}
      <input
        aria-label={m.compose_subject()}
        className="placeholder:text-muted-foreground h-11 w-full border-b bg-transparent text-base font-medium outline-none md:text-sm"
        onChange={({ target }) => {
          onChange({ subject: target.value });
        }}
        placeholder={m.compose_subject()}
        value={subject}
      />
    </div>
  );
};
