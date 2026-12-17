import { useQueryClient } from "@tanstack/react-query";
import { Option, Schema } from "effect";
import { useEffect } from "react";

import { AGENT_CHANGE_EVENT, AgentChange } from "@courriel/contracts/agents";

import { api } from "#/lib/api.ts";
import {
  renameLabelColors,
  setLabelColor,
} from "#/modules/mail/label-colors.ts";
import { refreshMail } from "#/modules/mail/mail-queries.ts";

const GATHER_MS = 1000;

const decode = Schema.decodeUnknownOption(AgentChange);

const followLabel = ({ account, label }: typeof AgentChange.Type) => {
  if (label === null) {
    return;
  }

  if (label.to === null) {
    setLabelColor(account, label.from, null);
  } else {
    renameLabelColors(account, label.from, label.to);
  }
};

/** Shows what an agent did through the desktop app: reads its mail again, once for the changes that come in a row. */
export const AgentWatch = () => {
  const queryClient = useQueryClient();

  useEffect(() => {
    const timers = new Map<string, number>();

    const refreshSoon = (account: string) => {
      if (timers.has(account)) {
        return;
      }

      const timer = globalThis.setTimeout(() => {
        timers.delete(account);

        // WARNING: read while a change of the User is on its way to Gmail, the mail comes back without it.
        if (
          queryClient.isMutating({
            mutationKey: api.mail.changeConversations.key(),
          }) > 0
        ) {
          refreshSoon(account);
        } else {
          void refreshMail(queryClient, account);
        }
      }, GATHER_MS);

      timers.set(account, Number(timer));
    };

    const onChange = (event: Event) => {
      const change =
        event instanceof CustomEvent ? decode(event.detail) : Option.none();

      if (Option.isSome(change)) {
        followLabel(change.value);
        refreshSoon(change.value.account);
      }
    };

    globalThis.addEventListener(AGENT_CHANGE_EVENT, onChange);

    return () => {
      globalThis.removeEventListener(AGENT_CHANGE_EVENT, onChange);

      for (const timer of timers.values()) {
        globalThis.clearTimeout(timer);
      }
    };
  }, [queryClient]);

  return null;
};
