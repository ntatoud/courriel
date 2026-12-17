import { RiCloseLine, RiResetLeftLine } from "@remixicon/react";
import {
  useAppHotkeys,
  useCustomHotkeys,
  useFormatForDisplay,
  useHotkeyRecorder,
} from "@tanstack/react-hotkeys";
import type { AppHotkeyId } from "@tanstack/react-hotkeys";
import { useId, useRef } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { fieldErrorClassName } from "@courriel/ui/field";

import { shortcutName } from "#/modules/shortcuts/shortcut-groups.ts";
import { useKeyRefusal } from "#/modules/shortcuts/use-key-refusal.ts";

const NEXT_KEY_MS = 1000;

export const ShortcutRow = ({
  id,
  onRefuse,
  refusal,
}: {
  readonly id: AppHotkeyId;
  readonly onRefuse: (refusal: string | null) => void;
  readonly refusal: string | null;
}) => {
  const keysId = useId();
  const keyButton = useRef<HTMLButtonElement>(null);
  const { defaultHotkey, hotkey } = useAppHotkeys()[id];
  const { customHotkeys, setCustomHotkey } = useCustomHotkeys();
  const formatForDisplay = useFormatForDisplay();
  const refusalOf = useKeyRefusal();
  const name = shortcutName(id);

  const remove = () => {
    onRefuse(null);
    setCustomHotkey(id, null);
    keyButton.current?.focus();
  };

  const reset = () => {
    const refused = refusalOf(id, defaultHotkey);
    onRefuse(refused);

    if (refused === null) {
      setCustomHotkey(id, defaultHotkey);
      keyButton.current?.focus();
    }
  };

  const recorder = useHotkeyRecorder({
    idleTimeoutMs: NEXT_KEY_MS,
    maxSteps: 2,
    onCancel: () => {
      onRefuse(null);
    },
    onClear: remove,
    onRecord: (recorded, pressed) => {
      onRefuse(null);
      setCustomHotkey(id, recorded, pressed);
    },
    onReject: ({ message }) => {
      onRefuse(message ?? m.shortcuts_unusable());
      recorder.stopRecording();
      recorder.startRecording();
    },
    validate: (recorded, pressed) => refusalOf(id, recorded, pressed) ?? true,
  });

  const { isRecording, startRecording, steps, stopRecording } = recorder;

  const keysShown = () => {
    if (isRecording) {
      return steps.length === 0
        ? m.shortcuts_recording()
        : formatForDisplay(steps);
    }

    return hotkey === null ? m.shortcuts_none() : formatForDisplay(hotkey);
  };

  return (
    <li className="flex flex-col gap-1">
      <div className="flex min-h-9 items-center gap-1 pointer-coarse:min-h-11">
        <span className="min-w-0 flex-1 text-sm wrap-anywhere">{name}</span>
        {id in customHotkeys ? (
          <Button
            aria-label={m.shortcuts_reset({ name })}
            onClick={reset}
            size="icon-sm"
            variant="ghost"
          >
            <RiResetLeftLine aria-hidden />
          </Button>
        ) : null}
        <Button
          aria-describedby={keysId}
          aria-label={m.shortcuts_change({ name })}
          className={hotkey === null ? "text-muted-foreground" : undefined}
          onBlur={stopRecording}
          onClick={() => {
            onRefuse(null);
            startRecording();
          }}
          ref={keyButton}
          size="sm"
          variant={isRecording ? "secondary" : "outline"}
        >
          <span id={keysId}>{keysShown()}</span>
        </Button>
        <span className="size-8">
          {hotkey === null ? null : (
            <Button
              aria-label={m.shortcuts_remove({ name })}
              className="text-muted-foreground"
              onClick={remove}
              size="icon-sm"
              variant="ghost"
            >
              <RiCloseLine aria-hidden />
            </Button>
          )}
        </span>
      </div>
      {refusal === null ? null : (
        <p className={fieldErrorClassName} role="alert">
          {refusal}
        </p>
      )}
    </li>
  );
};
