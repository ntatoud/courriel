import { useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Option, Schema } from "effect";
import { useEffect } from "react";

import { AGENT_CHANGE_EVENT, AgentChange } from "@courriel/contracts/agents";

import { api } from "#/lib/api.ts";
import { useAgentQuestions } from "#/modules/desktop/use-agent-questions.ts";
import { refileFilters } from "#/modules/filters/kept-filters.ts";
import {
  renameLabelColors,
  setLabelColor,
} from "#/modules/mail/label-colors.ts";
import { folderAfter } from "#/modules/mail/label-folder.ts";
import { showLabelChange } from "#/modules/mail/mail-cache.ts";
import { refreshMail } from "#/modules/mail/mail-queries.ts";

const GATHER_MS = 1000;

const decode = Schema.decodeUnknownOption(AgentChange);

const followLabel = (
  queryClient: QueryClient,
  { account, label }: typeof AgentChange.Type
) => {
  if (label === null) {
    return;
  }

  showLabelChange(queryClient, account, label);
  refileFilters(account, label);

  if (label.to === null) {
    setLabelColor(account, label.from, null);
  } else {
    renameLabelColors(account, label.from, label.to);
  }
};

/** Answers the desktop app for an agent, and shows what one did through it: reads its mail again, once for the changes that come in a row. */
export const AgentWatch = () => {
  const queryClient = useQueryClient();
  const router = useRouter();

  useAgentQuestions();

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

    const leaveStaleFolder = ({ account, label }: typeof AgentChange.Type) => {
      const shown = router.state.matches.at(-1)?.params;

      if (
        label === null ||
        shown === undefined ||
        !("folder" in shown) ||
        !("account" in shown) ||
        shown.account !== account
      ) {
        return;
      }

      const folder = folderAfter(shown.folder, label);

      if (folder !== shown.folder) {
        void router.navigate({
          params: (params) => ({ ...params, folder }),
          replace: true,
          search: true,
          to: ".",
        });
      }
    };

    const onChange = (event: Event) => {
      const change =
        event instanceof CustomEvent ? decode(event.detail) : Option.none();

      if (Option.isSome(change)) {
        followLabel(queryClient, change.value);
        leaveStaleFolder(change.value);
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
  }, [queryClient, router]);

  return null;
};
