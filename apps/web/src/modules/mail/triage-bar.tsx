import { RiMoreLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Menu, MenuContent, MenuTrigger } from "@courriel/ui/menu";

import { ActButton } from "#/modules/mail/act-button.tsx";
import { FilingItems } from "#/modules/mail/filing-items.tsx";
import { useTriage } from "#/modules/mail/triage-context.ts";
import { useTriageActs } from "#/modules/mail/use-triage-acts.tsx";
import type { Triaged } from "#/modules/mail/use-triage-acts.tsx";

export const TriageBar = ({
  conversations,
}: {
  readonly conversations: readonly Triaged[];
}) => {
  const { isOffline } = useTriage();
  const acts = useTriageActs(conversations);

  return (
    <div className="flex items-center">
      {acts.map(({ act, icon, label }) => (
        <ActButton
          act={act}
          icon={icon}
          key={act._tag}
          label={label}
          targets={conversations}
        />
      ))}
      <Menu>
        <MenuTrigger
          render={
            <Button
              aria-label={m.mail_more_actions()}
              disabled={isOffline}
              focusableWhenDisabled
              size="icon"
              variant="ghost"
            />
          }
        >
          <RiMoreLine aria-hidden />
        </MenuTrigger>
        <MenuContent>
          <FilingItems targets={conversations} />
        </MenuContent>
      </Menu>
    </div>
  );
};
