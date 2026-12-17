import { RiMoreLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@courriel/ui/menu";

import { useAnswers } from "#/modules/compose/use-answers.ts";
import type { Answered } from "#/modules/compose/use-answers.ts";

export const MessageMenu = ({
  name: sender,
  ...answered
}: Answered & { readonly name: string }) => {
  const answers = useAnswers(answered);

  return (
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
        {answers.map(({ icon: Icon, name, start }) => (
          <MenuItem key={name} onSelect={start}>
            <Icon aria-hidden />
            {name}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
};
