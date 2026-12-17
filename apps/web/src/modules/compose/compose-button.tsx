import { RiEditLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@courriel/ui/tooltip";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { useCompose } from "#/modules/compose/compose-context.ts";
import { blankDraft } from "#/modules/compose/draft.ts";

export const ComposeButton = ({
  className,
  isCompact = false,
  onCompose,
}: {
  readonly className: string;
  /** Only its icon, the words in a tooltip. */
  readonly isCompact?: boolean;
  readonly onCompose?: (() => void) | undefined;
}) => {
  const account = useAccount();
  const { write } = useCompose();

  return (
    <Tooltip disabled={!isCompact} type="label">
      <TooltipTrigger
        render={
          <Button
            className={className}
            onClick={() => {
              onCompose?.();
              write(blankDraft(account));
            }}
          />
        }
      >
        <RiEditLine aria-hidden />
        {isCompact ? null : m.compose_new()}
      </TooltipTrigger>
      <TooltipContent side="right">{m.compose_new()}</TooltipContent>
    </Tooltip>
  );
};
