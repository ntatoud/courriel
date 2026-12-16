import { useEffect, useEffectEvent } from "react";

import type { Target } from "#/modules/mail/mail-act.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";

/** Once for each conversation opened: marked unread again while it is still on screen, it stays unread. */
export const useReadOnOpen = ({
  unread,
  ...conversation
}: Target & { readonly unread: boolean }) => {
  const { act } = useTriage();

  const markRead = useEffectEvent((id: string) => {
    if (unread) {
      void act({ _tag: "MarkRead", read: true }, [{ ...conversation, id }]);
    }
  });

  useEffect(() => {
    markRead(conversation.id);
  }, [conversation.id]);
};
