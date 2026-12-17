import { useHotkeys } from "@tanstack/react-hotkeys";

import { Button } from "@courriel/ui/button";

import { HotkeyTooltip } from "#/modules/app/hotkey-tooltip.tsx";
import { useAnswers } from "#/modules/compose/use-answers.ts";
import type { Answered } from "#/modules/compose/use-answers.ts";
import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

/** The ways to answer a conversation, and their keys; `message` is the last one sent in it. */
export const ReplyBar = (answered: Answered) => {
  const answers = useAnswers(answered);

  useHotkeys(
    answers.map(({ shortcut, start }) => ({
      callback: start,
      hotkey: appHotkeys[shortcut],
    })),
    { requireReset: true }
  );

  return (
    <div className="flex items-center">
      {answers.map(({ icon: Icon, name, shortcut, start }, index) => {
        const isMain = index === 0;

        return (
          <HotkeyTooltip
            button={
              <Button
                aria-label={name}
                className={isMain ? "md:w-auto md:gap-1.5 md:px-3" : undefined}
                onClick={start}
                size="icon"
                variant="ghost"
              />
            }
            key={name}
            label={name}
            shortcut={shortcut}
          >
            <Icon aria-hidden />
            {isMain ? <span className="hidden md:inline">{name}</span> : null}
          </HotkeyTooltip>
        );
      })}
    </div>
  );
};
