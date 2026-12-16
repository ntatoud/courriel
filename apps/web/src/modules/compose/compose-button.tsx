import { RiEditLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { useCompose } from "#/modules/compose/compose-context.ts";
import { blankDraft } from "#/modules/compose/draft.ts";

export const ComposeButton = ({
  className,
  onCompose,
}: {
  readonly className: string;
  readonly onCompose?: (() => void) | undefined;
}) => {
  const { write } = useCompose();

  return (
    <Button
      className={className}
      onClick={() => {
        onCompose?.();
        write(blankDraft());
      }}
    >
      <RiEditLine aria-hidden />
      {m.compose_new()}
    </Button>
  );
};
