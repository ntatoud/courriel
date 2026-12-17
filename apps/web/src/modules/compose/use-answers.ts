import {
  RiReplyAllLine,
  RiReplyLine,
  RiShareForwardLine,
} from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import type { AppHotkeyId } from "@tanstack/react-hotkeys";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { useCompose } from "#/modules/compose/compose-context.ts";
import { forwardDraft, othersOf, replyDraft } from "#/modules/compose/draft.ts";
import { shortcutName } from "#/modules/shortcuts/shortcut-groups.ts";

export interface Answered {
  readonly folder: string;
  readonly message: ConversationMessage;
}

interface Answer {
  readonly icon: RemixiconComponentType;
  readonly name: string;
  readonly shortcut: AppHotkeyId;
  readonly start: () => void;
}

/** The ways to answer `message`: to all only when there is someone else to answer. */
export const useAnswers = ({ folder, message }: Answered) => {
  const account = useAccount();
  const { write } = useCompose();

  const toAll: Answer = {
    icon: RiReplyAllLine,
    name: shortcutName("compose.reply-all"),
    shortcut: "compose.reply-all",
    start: () => {
      write(replyDraft(message, account, { isToAll: true }));
    },
  };

  const answers: readonly Answer[] = [
    {
      icon: RiReplyLine,
      name: shortcutName("compose.reply"),
      shortcut: "compose.reply",
      start: () => {
        write(replyDraft(message, account, { isToAll: false }));
      },
    },
    ...(othersOf(message, account).length > 0 ? [toAll] : []),
    {
      icon: RiShareForwardLine,
      name: shortcutName("compose.forward"),
      shortcut: "compose.forward",
      start: () => {
        write(forwardDraft(message, { account, folder }));
      },
    },
  ];

  return answers;
};
