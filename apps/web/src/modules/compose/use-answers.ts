import {
  RiReplyAllLine,
  RiReplyLine,
  RiShareForwardLine,
} from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import type { Hotkey } from "@tanstack/react-hotkeys";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { m } from "@courriel/i18n/messages";

import { useCompose } from "#/modules/compose/compose-context.ts";
import { forwardDraft, othersOf, replyDraft } from "#/modules/compose/draft.ts";

export interface Answered {
  readonly email: string;
  readonly folder: string;
  readonly message: ConversationMessage;
}

interface Answer {
  readonly hotkey: Hotkey;
  readonly icon: RemixiconComponentType;
  readonly name: string;
  readonly start: () => void;
}

/** The ways to answer `message`: to all only when there is someone else to answer. */
export const useAnswers = ({ email, folder, message }: Answered) => {
  const { write } = useCompose();

  const toAll: Answer = {
    hotkey: "A",
    icon: RiReplyAllLine,
    name: m.compose_reply_all(),
    start: () => {
      write(replyDraft(message, email, { isToAll: true }));
    },
  };

  const answers: readonly Answer[] = [
    {
      hotkey: "R",
      icon: RiReplyLine,
      name: m.compose_reply(),
      start: () => {
        write(replyDraft(message, email, { isToAll: false }));
      },
    },
    ...(othersOf(message, email).length > 0 ? [toAll] : []),
    {
      hotkey: "F",
      icon: RiShareForwardLine,
      name: m.compose_forward(),
      start: () => {
        write(forwardDraft(message, folder));
      },
    },
  ];

  return answers;
};
