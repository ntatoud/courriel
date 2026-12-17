import { Match, Order, Struct, Array as Arr } from "effect";

import { categoryOf } from "@courriel/contracts/mail/category";
import { Conversation } from "@courriel/contracts/mail/conversation";
import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import type { Folder } from "@courriel/contracts/mail/folder";

import type { Pages } from "#/modules/mail/hidden-drafts.ts";
import { lastReceivedOf, lastSentOf } from "#/modules/mail/last-sent.ts";
import { isApart } from "#/modules/mail/mail-act.ts";
import type { Change } from "#/modules/mail/mail-act.ts";

type Action = Change["action"];

export const inboxPlaceOf = ({ folders }: ConversationSummary) =>
  folders.find((id) => categoryOf(id) !== null) ?? "inbox";

const mailboxOf = (folder: string) =>
  categoryOf(folder) === null ? folder : "inbox";

export const leaves = (folder: string, action: Action) =>
  Match.valueTags(action, {
    Delete: () => true,
    File: ({ remove }) => remove.includes(mailboxOf(folder)),
    MarkRead: () => false,
    Restore: () => isApart(folder),
    Spam: () => folder !== "spam",
    Star: ({ starred }) => folder === "starred" && !starred,
    Trash: () => folder !== "trash",
  });

const reaches = (mailbox: string, action: Action) =>
  Match.valueTags(action, {
    Delete: () => false,
    File: ({ add }) => add.includes(mailbox),
    MarkRead: () => false,
    Restore: ({ folders }) => mailbox === "all" || folders.includes(mailbox),
    Spam: () => mailbox === "spam",
    Star: ({ starred }) => mailbox === "starred" && starred,
    Trash: () => mailbox === "trash",
  });

const enters = (
  folder: string,
  action: Action,
  conversation: ConversationSummary
) =>
  reaches(mailboxOf(folder), action) &&
  (mailboxOf(folder) !== "inbox" || inboxPlaceOf(conversation) === folder);

const refiled = (folders: readonly string[], action: Action) =>
  Match.valueTags(action, {
    Delete: () => [],
    File: ({ add, remove }) => {
      const kept = new Set([...folders, ...add]);

      for (const id of remove) {
        kept.delete(id);
      }

      return [...kept];
    },
    MarkRead: () => folders,
    Restore: ({ folders: home }) => home,
    Spam: () => [],
    Star: () => folders,
    Trash: () => [],
  });

const unreadInAfter = (
  { folders, primary, unread, unreadIn }: ConversationSummary,
  { action, folder }: Pick<Change, "action" | "folder">
) => {
  const counting = (ids: readonly string[]) =>
    ids.filter((id) => id !== "inbox" || primary);

  const ifUnread = (ids: readonly string[]) => (unread ? ids : []);

  return Match.valueTags(action, {
    Delete: () => [],
    File: ({ add, remove }) => {
      const left = new Set(remove);

      return ifUnread(
        [...new Set([...unreadIn, ...counting(add)])].filter(
          (id) => !left.has(id)
        )
      );
    },
    MarkRead: ({ read }) =>
      read
        ? []
        : [
            ...new Set([
              ...unreadIn,
              ...(isApart(folder) ? [folder] : counting(folders)),
            ]),
          ],
    Restore: ({ folders: home }) => ifUnread(counting(home)),
    Spam: () => ifUnread(["spam"]),
    Star: () => unreadIn,
    Trash: () => ifUnread(["trash"]),
  });
};

const changed = (conversation: ConversationSummary, change: Change) => {
  const { action } = change;

  return ConversationSummary.make(
    Struct.assign(conversation, {
      folders: refiled(conversation.folders, action),
      starred: action._tag === "Star" ? action.starred : conversation.starred,
      unread: action._tag === "MarkRead" ? !action.read : conversation.unread,
      unreadIn: unreadInAfter(conversation, change),
    })
  );
};

/** `known` with the counts that hold each now that `change` is made: what an undo starts from. */
export const countedAfter = (
  known: readonly ConversationSummary[],
  change: Pick<Change, "action" | "folder">
) =>
  known.map((conversation) =>
    ConversationSummary.make(
      Struct.assign(conversation, {
        unreadIn: unreadInAfter(conversation, change),
      })
    )
  );

const timeOf = ({ date }: ConversationSummary) => date?.getTime() ?? 0;

const withArrivals = (
  list: ConversationList,
  arrivals: readonly ConversationSummary[]
) => {
  const oldest = list.conversations.at(-1);

  const fitting = arrivals.filter(
    (arrival) =>
      list.next === null ||
      (oldest !== undefined && timeOf(arrival) >= timeOf(oldest))
  );

  return Arr.sortWith(
    [...list.conversations, ...fitting],
    timeOf,
    Order.flip(Order.Number)
  );
};

/** `list` with `change` done: a conversation it brings in joins `list` when `isFirst`, as a page after holds older ones. */
export const changeList = (
  list: ConversationList,
  {
    change,
    folder,
    isFirst,
    known,
  }: {
    readonly change: Change;
    readonly folder: string;
    readonly isFirst: boolean;
    readonly known: readonly ConversationSummary[];
  }
) => {
  const { action } = change;
  const asked = new Set(change.ids);
  const here = new Set(list.conversations.map(({ id }) => id));

  const arrivals = isFirst
    ? known.flatMap((conversation) =>
        here.has(conversation.id) || !enters(folder, action, conversation)
          ? []
          : [changed(conversation, change)]
      )
    : [];

  const conversations = list.conversations.flatMap((conversation) => {
    if (!asked.has(conversation.id)) {
      return [conversation];
    }

    return leaves(folder, action) ? [] : [changed(conversation, change)];
  });

  const next = ConversationList.make(Struct.assign(list, { conversations }));

  return arrivals.length > 0
    ? ConversationList.make(
        Struct.assign(next, { conversations: withArrivals(next, arrivals) })
      )
    : next;
};

export const changePages = (
  pages: Pages,
  folder: string,
  change: Change,
  known: readonly ConversationSummary[]
) => {
  const loaded = new Set(
    pages.pages.flatMap(({ conversations }) =>
      conversations.map(({ id }) => id)
    )
  );

  const coming = known.filter(({ id }) => !loaded.has(id));

  return {
    ...pages,
    pages: pages.pages.map((list, index) =>
      changeList(list, { change, folder, isFirst: index === 0, known: coming })
    ),
  } satisfies Pages;
};

export const unreadAfter = (
  { id, unread }: Folder,
  change: Change,
  known: readonly ConversationSummary[]
) => {
  const inIt = (ids: readonly string[]) => (ids.includes(id) ? 1 : 0);
  let after = unread;

  for (const conversation of known) {
    after +=
      inIt(unreadInAfter(conversation, change)) - inIt(conversation.unreadIn);
  }

  return Math.max(0, after);
};

export const markMessages = (
  conversation: Conversation,
  action: Action,
  shown: Conversation
) => {
  const newest = lastSentOf(shown) ?? shown.messages.at(-1);
  const received = lastReceivedOf(shown) ?? newest;

  return Conversation.make(
    Struct.assign(conversation, {
      folders: refiled(conversation.folders, action),
      messages: conversation.messages.map((message) => {
        if (action._tag === "MarkRead") {
          return ConversationMessage.make(
            Struct.assign(message, {
              unread: !action.read && message === received,
            })
          );
        }

        return action._tag === "Star"
          ? ConversationMessage.make(
              Struct.assign(message, {
                starred: action.starred && message === newest,
              })
            )
          : message;
      }),
    })
  );
};
