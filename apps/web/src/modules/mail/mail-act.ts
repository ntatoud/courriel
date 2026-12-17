import { Array as Arr, identity, Match } from "effect";

import type { ConversationChange } from "@courriel/contracts/mail/conversation-change";
import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { labelOf } from "@courriel/contracts/mail/folder";

export type Change = typeof ConversationChange.Type;

type Action = Change["action"];

export type GroupAct = "archive" | "read";

export type Target = Pick<ConversationSummary, "folders" | "id">;

/** What the User asks for; how Gmail does it depends on the folder the conversations are in. */
export type Act =
  | { readonly _tag: "Archive" }
  | { readonly _tag: "Delete" }
  | {
      readonly _tag: "Label";
      readonly folder: string;
      readonly isOn: boolean;
    }
  | { readonly _tag: "MarkRead"; readonly read: boolean }
  | { readonly _tag: "Move"; readonly to: string }
  | { readonly _tag: "Spam" }
  | { readonly _tag: "Star"; readonly starred: boolean }
  | { readonly _tag: "Trash" };

const NONE: readonly string[] = [];

/** Whether Gmail keeps the folder apart from All Mail: what is in it has no label, and can be deleted for good. */
export const isApart = (folder: string) =>
  folder === "spam" || folder === "trash";

const file = (
  folder: string,
  add: readonly string[],
  remove: readonly string[]
) =>
  isApart(folder)
    ? ({ _tag: "Restore", folders: add } satisfies Action)
    : ({ _tag: "File", add, remove } satisfies Action);

const leftBy = (folder: string, to: string) =>
  [labelOf(folder) === null ? "inbox" : folder].filter((id) => id !== to);

const actionOf = (act: Act, folder: string) =>
  Match.valueTags(act, {
    Archive: () => file(folder, NONE, ["inbox"]),
    Delete: identity,
    Label: ({ folder: label, isOn }) =>
      file(folder, isOn ? [label] : NONE, isOn ? NONE : [label]),
    MarkRead: identity,
    Move: ({ to }) => file(folder, [to], leftBy(folder, to)),
    Spam: identity,
    Star: identity,
    Trash: identity,
  });

const backFrom = (
  action: Action,
  folder: string,
  folders: readonly string[]
) => {
  const held = new Set(folders);

  const home: Action = isApart(folder)
    ? { _tag: folder === "spam" ? "Spam" : "Trash" }
    : { _tag: "Restore", folders };

  return Match.valueTags(action, {
    Delete: () => null,
    File: ({ add, remove }) => ({
      action: {
        _tag: "File" as const,
        add: remove.filter((id) => held.has(id)),
        remove: add.filter((id) => !held.has(id)),
      },
      folder: "all",
    }),
    MarkRead: () => null,
    Restore: () => ({ action: home, folder: "all" }),
    Spam: () => ({ action: home, folder: "spam" }),
    Star: () => null,
    Trash: () => ({ action: home, folder: "trash" }),
  });
};

export const changeFor = (
  act: Act,
  folder: string,
  targets: readonly Target[]
) => {
  const action = actionOf(act, folder);
  const groups = Arr.groupBy(targets, ({ folders }) => folders.join("\n"));

  const undo = Object.values(groups).flatMap((group) => {
    const back = backFrom(action, folder, group[0].folders);

    return back === null ? [] : [{ ...back, ids: group.map(({ id }) => id) }];
  });

  return {
    change: { action, folder, ids: targets.map(({ id }) => id) },
    undo,
  };
};
