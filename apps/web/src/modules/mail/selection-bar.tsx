import { RiCloseLine } from "@remixicon/react";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Checkbox } from "@courriel/ui/checkbox";

import { TriageBar } from "#/modules/mail/triage-bar.tsx";
import { useTriage } from "#/modules/mail/triage-context.ts";
import { OfflineBanner } from "#/modules/offline/offline-banner.tsx";

export const SelectionBar = ({
  conversations,
}: {
  readonly conversations: readonly ConversationSummary[];
}) => {
  const { select, selected } = useTriage();
  const chosen = conversations.filter(({ id }) => selected.has(id));
  const isEvery = chosen.length === conversations.length;

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <Checkbox
        aria-label={m.mail_select_all()}
        checked={isEvery || "indeterminate"}
        onCheckedChange={() => {
          select(isEvery ? [] : conversations.map(({ id }) => id));
        }}
      />
      <output
        aria-label={m.mail_selected({ count: chosen.length })}
        className="min-w-0 flex-1 text-sm font-medium tabular-nums"
      >
        {chosen.length}
      </output>
      <OfflineBanner isCompact />
      <TriageBar conversations={chosen} />
      <Button
        aria-label={m.mail_select_none()}
        onClick={() => {
          select([]);
        }}
        size="icon"
        variant="ghost"
      >
        <RiCloseLine aria-hidden />
      </Button>
    </div>
  );
};
