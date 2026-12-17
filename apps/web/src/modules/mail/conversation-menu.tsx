import { RiMailCloseLine } from "@remixicon/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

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
import { AnswerItems, NoAnswerItems } from "#/modules/compose/answer-items.tsx";
import { shortcutOf } from "#/modules/mail/act-shortcut.ts";
import { FilingItems } from "#/modules/mail/filing-items.tsx";
import { lastSentOf, lastToLeave } from "#/modules/mail/last-sent.ts";
import { conversationQuery } from "#/modules/mail/mail-queries.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";
import { useTriageActs } from "#/modules/mail/use-triage-acts.tsx";
import { MenuKey } from "#/modules/shortcuts/menu-key.tsx";

const useRead = (id: string) => {
  const { folder } = useTriage();

  const { data: conversation } = useQuery(
    conversationQuery(useAccount(), folder, id)
  );

  return { conversation, folder };
};

interface ReadItem {
  readonly id: string;
  readonly keepsPlaces: boolean;
}

const Answers = ({ id, keepsPlaces }: ReadItem) => {
  const { conversation, folder } = useRead(id);
  const last = conversation && lastSentOf(conversation);

  if (last === undefined && !keepsPlaces) {
    return null;
  }

  return (
    <>
      {last === undefined ? (
        <NoAnswerItems />
      ) : (
        <AnswerItems folder={folder} keepsPlaces={keepsPlaces} message={last} />
      )}
      <MenuSeparator />
    </>
  );
};

const UnsubscribeItem = ({ id, keepsPlaces }: ReadItem) => {
  const { isOffline, unsubscribe } = useTriage();
  const { conversation } = useRead(id);
  const message = conversation && lastToLeave(conversation);
  const isOffered = conversation === undefined || message !== undefined;

  return isOffered || keepsPlaces ? (
    <MenuItem
      disabled={isOffline || message === undefined}
      onSelect={async () => {
        if (message !== undefined) {
          await unsubscribe(message);
        }
      }}
    >
      <RiMailCloseLine aria-hidden />
      {m.mail_unsubscribe()}
    </MenuItem>
  ) : null;
};

const Items = ({
  keepsPlaces,
  targets,
}: {
  readonly keepsPlaces: boolean;
  readonly targets: readonly ConversationSummary[];
}) => {
  const { act: run, folder, isOffline } = useTriage();
  const acts = useTriageActs(targets);

  return (
    <>
      {targets.length === 1 ? (
        <Answers id={targets[0].id} keepsPlaces={keepsPlaces} />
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
          <MenuKey id={shortcutOf(act)} />
        </MenuItem>
      ))}
      <MenuSeparator />
      <FilingItems targets={targets} />
      {targets.length === 1 && folder !== "spam" ? (
        <UnsubscribeItem id={targets[0].id} keepsPlaces={keepsPlaces} />
      ) : null}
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
}) => {
  const account = useAccount();
  const queryClient = useQueryClient();
  const { folder } = useTriage();
  const [keepsPlaces, setKeepsPlaces] = useState(false);

  const isRead = ({ id }: ConversationSummary) =>
    queryClient.getQueryData(
      conversationQuery(account, folder, id).queryKey
    ) !== undefined;

  return (
    <Menu
      onOpenChange={(isOpen, { cancel, event }) => {
        if (
          isOpen &&
          event instanceof PointerEvent &&
          event.pointerType === "touch"
        ) {
          cancel();
        } else if (isOpen) {
          setKeepsPlaces(!targets.every(isRead));
        }
      }}
    >
      <MenuContextTrigger render={row}>{children}</MenuContextTrigger>
      <MenuContent aria-label={m.mail_more_actions()}>
        <MenuGroup>
          <Items keepsPlaces={keepsPlaces} targets={targets} />
        </MenuGroup>
      </MenuContent>
    </Menu>
  );
};
