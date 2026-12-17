import { useHotkeys } from "@tanstack/react-hotkeys";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { HotkeyTooltip } from "#/modules/app/hotkey-tooltip.tsx";
import { useAnswers } from "#/modules/compose/use-answers.ts";
import type { Answered } from "#/modules/compose/use-answers.ts";

/** The ways to answer a conversation, and their keys; `message` is the last one sent in it. */
export const ReplyBar = (answered: Answered) => {
  const answers = useAnswers(answered);

  useHotkeys(
    answers.map(({ hotkey, name, start }) => ({
      callback: start,
      hotkey,
      options: { meta: { group: m.mail_shortcuts_write(), name } },
    })),
    { requireReset: true }
  );

  return (
    <div className="flex items-center">
      {answers.map(({ hotkey, icon: Icon, name, start }, index) => {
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
            hotkey={hotkey}
            key={name}
            label={name}
          >
            <Icon aria-hidden />
            {isMain ? <span className="hidden md:inline">{name}</span> : null}
          </HotkeyTooltip>
        );
      })}
    </div>
  );
};
