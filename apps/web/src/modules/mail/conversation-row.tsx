import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { constVoid } from "effect/Function";
import { useEffect, useRef } from "react";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { ConversationMenu } from "#/modules/mail/conversation-menu.tsx";
import { isApart } from "#/modules/mail/mail-act.ts";
import { conversationQuery } from "#/modules/mail/mail-queries.ts";
import { RowActions } from "#/modules/mail/row-actions.tsx";
import { RowCheckbox } from "#/modules/mail/row-checkbox.tsx";
import { RowText } from "#/modules/mail/row-text.tsx";
import { SwipeHint } from "#/modules/mail/swipe-hint.tsx";
import { useTriage } from "#/modules/mail/triage-context.ts";
import { useRowGestures } from "#/modules/mail/use-row-gestures.ts";

const TOUCH = "(pointer: coarse)";

const sidesOf = (folder: string, folders: readonly string[]) => {
  if (isApart(folder)) {
    return [];
  }

  return folders.includes("inbox")
    ? (["left", "right"] as const)
    : (["left"] as const);
};

const useReadAhead = (id: string, folder: string) => {
  const account = useAccount();
  const queryClient = useQueryClient();

  return () => {
    queryClient.query(conversationQuery(account, folder, id)).catch(constVoid);
  };
};

const Unread = ({ isSelecting }: { readonly isSelecting: boolean }) => (
  <span
    className={`bg-primary absolute top-4.5 left-2 size-2 rounded-full ${isSelecting ? "opacity-0" : "pointer-fine:group-hover/row:opacity-0"}`}
  >
    <span className="sr-only">{m.mail_unread()}</span>
  </span>
);

const useInSight = (isOpen: boolean) => {
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (isOpen) {
      ref.current?.scrollIntoView({ block: "nearest" });
    }
  }, [isOpen]);

  return ref;
};

const RowLink = ({
  conversation,
  folder,
  isOpen,
  isSelected,
  isSelecting,
  now,
  onToggle,
}: {
  readonly conversation: ConversationSummary;
  readonly folder: string;
  readonly isOpen: boolean;
  readonly isSelected: boolean;
  readonly isSelecting: boolean;
  readonly now: Date;
  readonly onToggle: (id: string, isRange: boolean) => void;
}) => {
  const account = useAccount();
  const readAhead = useReadAhead(conversation.id, folder);
  const link = useInSight(isOpen);

  const { id, unread } = conversation;

  return (
    <Link
      className={`group-data-swiping/row:bg-background touch-callout-none hover:bg-row-hover active:bg-row-hover group-data-open/row:bg-row-hover focus-visible:ring-ring/50 data-[status=active]:bg-row-selected relative flex translate-x-(--swipe) flex-col gap-0.5 rounded-xl py-2.5 pr-2 pl-7 text-sm outline-none select-none focus-visible:ring-3 focus-visible:ring-inset ${unread ? "font-semibold" : ""} ${isSelected ? "bg-row-selected" : ""}`}
      onClick={(event) => {
        if (isSelecting && window.matchMedia(TOUCH).matches) {
          event.preventDefault();
          onToggle(id, false);
        }
      }}
      onFocus={readAhead}
      onPointerEnter={readAhead}
      params={{ account, conversation: id, folder }}
      ref={link}
      search
      to="/mail/u/$account/$folder/$conversation"
    >
      {unread ? <Unread isSelecting={isSelecting} /> : null}
      <RowText conversation={conversation} folder={folder} now={now} />
    </Link>
  );
};

/** Pointing at a conversation, or reaching it with the keyboard, already reads it: it opens at once. The open one scrolls into sight. */
export const ConversationRow = ({
  conversation,
  folder,
  isOpen,
  isSelected,
  isSelecting,
  now,
  onToggle,
  targets,
}: {
  readonly conversation: ConversationSummary;
  readonly folder: string;
  readonly isOpen: boolean;
  readonly isSelected: boolean;
  readonly isSelecting: boolean;
  readonly now: Date;
  readonly onToggle: (id: string, isRange: boolean) => void;
  /** What its menu acts on: the whole selection when the row is in it. */
  readonly targets: readonly ConversationSummary[];
}) => {
  const { act, isOffline } = useTriage();

  const { folders, id } = conversation;

  const sides = sidesOf(folder, folders);

  const gestures = useRowGestures({
    onHold: () => {
      onToggle(id, false);
    },
    onSwipe: (side) => {
      void act({ _tag: side === "right" ? "Archive" : "Trash" }, [
        conversation,
      ]);
    },
    sides: isSelecting || isOffline ? [] : sides,
  });

  return (
    <ConversationMenu
      row={
        <li
          className="group/row contain-row row-separator relative touch-pan-y px-2 py-px"
          data-selected={isSelected || undefined}
          {...gestures}
        />
      }
      targets={targets}
    >
      {sides.length === 0 ? null : <SwipeHint />}
      <RowLink
        conversation={conversation}
        folder={folder}
        isOpen={isOpen}
        isSelected={isSelected}
        isSelecting={isSelecting}
        now={now}
        onToggle={onToggle}
      />
      <RowCheckbox
        isSelected={isSelected}
        isSelecting={isSelecting}
        onToggle={(isRange) => {
          onToggle(id, isRange);
        }}
      />
      {isSelecting ? null : <RowActions conversation={conversation} />}
    </ConversationMenu>
  );
};
