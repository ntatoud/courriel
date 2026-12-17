import {
  RiReplyAllLine,
  RiReplyLine,
  RiShareForwardLine,
} from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import { useHotkeys } from "@tanstack/react-hotkeys";
import type { Hotkey } from "@tanstack/react-hotkeys";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { useCompose } from "#/modules/compose/compose-context.ts";
import { forwardDraft, othersOf, replyDraft } from "#/modules/compose/draft.ts";
import type { Draft } from "#/modules/compose/draft.ts";

interface Answer {
  readonly draft: () => Draft;
  readonly hotkey: Hotkey;
  readonly icon: RemixiconComponentType;
  readonly name: string;
}

/** The ways to answer `message`, the last of its conversation. */
export const ReplyBar = ({
  email,
  folder,
  message,
}: {
  readonly email: string;
  readonly folder: string;
  readonly message: ConversationMessage;
}) => {
  const { write } = useCompose();

  const toAll: Answer = {
    draft: () => replyDraft(message, email, { isToAll: true }),
    hotkey: "A",
    icon: RiReplyAllLine,
    name: m.compose_reply_all(),
  };

  const answers: readonly Answer[] = [
    {
      draft: () => replyDraft(message, email, { isToAll: false }),
      hotkey: "R",
      icon: RiReplyLine,
      name: m.compose_reply(),
    },
    ...(othersOf(message, email).length > 0 ? [toAll] : []),
    {
      draft: () => forwardDraft(message, folder),
      hotkey: "F",
      icon: RiShareForwardLine,
      name: m.compose_forward(),
    },
  ];

  useHotkeys(
    answers.map(({ draft, hotkey, name }) => ({
      callback: () => {
        write(draft());
      },
      hotkey,
      options: { meta: { group: m.mail_shortcuts_write(), name } },
    })),
    { requireReset: true }
  );

  return (
    <div className="flex flex-wrap gap-2">
      {answers.map(({ draft, icon: Icon, name }) => (
        <Button
          key={name}
          onClick={() => {
            write(draft());
          }}
          variant="outline"
        >
          <Icon aria-hidden />
          {name}
        </Button>
      ))}
    </div>
  );
};
