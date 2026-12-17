import { useQuery } from "@tanstack/react-query";
import type { ReactElement, ReactNode } from "react";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
} from "@courriel/ui/menu";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { AnswerItems } from "#/modules/compose/answer-items.tsx";
import { FilingItems } from "#/modules/mail/filing-items.tsx";
import { lastSentOf } from "#/modules/mail/last-sent.ts";
import { conversationQuery } from "#/modules/mail/mail-queries.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";
import { useTriageActs } from "#/modules/mail/use-triage-acts.tsx";
import { shortcutName } from "#/modules/shortcuts/shortcut-groups.ts";

const Answers = ({ id }: { readonly id: string }) => {
  const { folder } = useTriage();

  const { data: conversation } = useQuery(
    conversationQuery(useAccount(), folder, id)
  );

  const last: ConversationMessage | undefined =
    conversation && lastSentOf(conversation);

  if (conversation === undefined) {
    return (
      <>
        <MenuItem disabled>{shortcutName("compose.reply")}</MenuItem>
        <MenuItem disabled>{shortcutName("compose.forward")}</MenuItem>
        <MenuSeparator />
      </>
    );
  }

  return last === undefined ? null : (
    <>
      <AnswerItems folder={folder} message={last} />
      <MenuSeparator />
    </>
  );
};

const Items = ({
  targets,
}: {
  readonly targets: readonly ConversationSummary[];
}) => {
  const { act: run, isOffline } = useTriage();
  const acts = useTriageActs(targets);

  return (
    <>
      {targets.length === 1 ? (
        <Answers id={targets[0].id} />
      ) : (
        <MenuGroupLabel>
          {m.mail_selected({ count: targets.length })}
        </MenuGroupLabel>
      )}
      {acts.map(({ act, icon, label }) => (
        <MenuItem
          destructive={act._tag === "Delete"}
          disabled={isOffline}
          key={act._tag}
          onSelect={async () => {
            await run(act, targets);
          }}
        >
          {icon}
          {label}
        </MenuItem>
      ))}
      <MenuSeparator />
      <FilingItems targets={targets} />
    </>
  );
};

/** What can be done to `targets` without opening them, on a right-click on `row`. A finger held on a row selects it instead. */
export const ConversationMenu = ({
  children,
  row,
  targets,
}: {
  readonly children: ReactNode;
  readonly row: ReactElement;
  readonly targets: readonly ConversationSummary[];
}) => (
  <Menu
    onOpenChange={(isOpen, { cancel, event }) => {
      if (
        isOpen &&
        event instanceof PointerEvent &&
        event.pointerType === "touch"
      ) {
        cancel();
      }
    }}
  >
    <MenuContextTrigger render={row}>{children}</MenuContextTrigger>
    <MenuContent aria-label={m.mail_more_actions()}>
      <MenuGroup>
        <Items targets={targets} />
      </MenuGroup>
    </MenuContent>
  </Menu>
);
