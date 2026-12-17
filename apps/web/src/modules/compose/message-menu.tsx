import { RiMoreLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Menu, MenuContent, MenuTrigger } from "@courriel/ui/menu";

import { AnswerItems } from "#/modules/compose/answer-items.tsx";
import type { Answered } from "#/modules/compose/use-answers.ts";

export const MessageMenu = ({
  name: sender,
  ...answered
}: Answered & { readonly name: string }) => (
  <Menu>
    <MenuTrigger
      render={
        <Button
          aria-label={m.mail_message_actions({ name: sender })}
          className="-my-1 -mr-1"
          size="icon-xs"
          variant="ghost"
        />
      }
    >
      <RiMoreLine aria-hidden className="size-4" />
    </MenuTrigger>
    <MenuContent>
      <AnswerItems {...answered} />
    </MenuContent>
  </Menu>
);
