import {
  RiAttachment2,
  RiDeleteBinLine,
  RiSendPlaneFill,
} from "@remixicon/react";
import { useFormatForDisplay } from "@tanstack/react-hotkeys";
import { useRef } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@courriel/ui/tooltip";

export const ComposerActions = ({
  isOffline,
  onAttach,
  onDiscard,
  onSend,
}: {
  readonly isOffline: boolean;
  readonly onAttach: (files: readonly File[]) => void;
  readonly onDiscard: () => void;
  readonly onSend: () => void;
}) => {
  const chooser = useRef<HTMLInputElement>(null);
  const formatForDisplay = useFormatForDisplay();

  return (
    <footer className="flex shrink-0 items-center gap-1 border-t px-4 py-2.5">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              className="mr-1"
              disabled={isOffline}
              focusableWhenDisabled
              onClick={onSend}
            />
          }
        >
          <RiSendPlaneFill aria-hidden />
          {m.compose_send()}
        </TooltipTrigger>
        <TooltipContent>
          {isOffline ? (
            m.compose_offline()
          ) : (
            <kbd className="opacity-70" data-slot="kbd">
              {formatForDisplay("Mod+Enter")}
            </kbd>
          )}
        </TooltipContent>
      </Tooltip>
      <input
        className="cursor-pointer"
        aria-label={m.compose_attach()}
        hidden
        multiple
        onChange={({ target }) => {
          onAttach([...(target.files ?? [])]);
          target.value = "";
        }}
        ref={chooser}
        type="file"
      />
      <Button
        aria-label={m.compose_attach()}
        onClick={() => {
          chooser.current?.click();
        }}
        size="icon"
        variant="ghost"
      >
        <RiAttachment2 aria-hidden />
      </Button>
      <Button
        aria-label={m.compose_discard()}
        className="ml-auto"
        onClick={onDiscard}
        size="icon"
        variant="ghost"
      >
        <RiDeleteBinLine aria-hidden />
      </Button>
    </footer>
  );
};
