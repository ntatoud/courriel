import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { constVoid } from "effect/Function";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";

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

/** Pointing at a conversation, or reaching it with the keyboard, already reads it: it opens at once. */
export const ConversationRow = ({
  conversation,
  email,
  folder,
  isSelected,
  isSelecting,
  now,
  onToggle,
}: {
  readonly conversation: ConversationSummary;
  readonly email: string;
  readonly folder: string;
  readonly isSelected: boolean;
  readonly isSelecting: boolean;
  readonly now: Date;
  readonly onToggle: (id: string, isRange: boolean) => void;
}) => {
  const queryClient = useQueryClient();
  const { act, isOffline } = useTriage();

  const { folders, id, unread } = conversation;

  const readAhead = () => {
    queryClient.query(conversationQuery(folder, id)).catch(constVoid);
  };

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
    <li className="group/row contain-row relative touch-pan-y" {...gestures}>
      {sides.length === 0 ? null : <SwipeHint />}
      <Link
        className={`group-data-swiping/row:bg-background touch-callout-none hover:bg-row-hover focus-visible:ring-ring/50 data-[status=active]:bg-row-selected relative flex translate-x-(--swipe) flex-col gap-0.5 border-b py-2.5 pr-4 pl-9 text-sm outline-none select-none focus-visible:ring-3 focus-visible:ring-inset ${unread ? "font-semibold" : ""} ${isSelected ? "bg-row-selected" : ""}`}
        onClick={(event) => {
          if (isSelecting && window.matchMedia(TOUCH).matches) {
            event.preventDefault();
            onToggle(id, false);
          }
        }}
        onFocus={readAhead}
        onPointerEnter={readAhead}
        params={{ conversation: id, folder }}
        search
        to="/mail/$folder/$conversation"
      >
        {unread ? (
          <span
            className={`bg-primary absolute top-4.5 left-4 size-2 rounded-full ${isSelecting ? "opacity-0" : "pointer-fine:group-hover/row:opacity-0"}`}
          >
            <span className="sr-only">{m.mail_unread()}</span>
          </span>
        ) : null}
        <RowText
          conversation={conversation}
          email={email}
          folder={folder}
          now={now}
        />
      </Link>
      <RowCheckbox
        isSelected={isSelected}
        isSelecting={isSelecting}
        onToggle={(isRange) => {
          onToggle(id, isRange);
        }}
      />
      {isSelecting ? null : (
        <RowActions conversation={conversation} folder={folder} />
      )}
    </li>
  );
};
