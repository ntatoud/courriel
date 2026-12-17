import { Array as Arr, Effect, Match } from "effect";
import type { ImapFlow } from "imapflow";

import type { ConversationChange } from "@courriel/contracts/mail/conversation-change";
import { FolderNotFound } from "@courriel/contracts/mail/errors";

import { done, withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { uidsOf } from "#/modules/mail/lib/conversation-list.ts";
import {
  newestOf,
  newestReceivedOf,
  withInboxLabel,
} from "#/modules/mail/lib/envelope.ts";
import { labelsOf, pathOf, wholePathOf } from "#/modules/mail/lib/folders.ts";
import { bySequence } from "#/modules/mail/lib/scan.ts";

type Action = (typeof ConversationChange.Type)["action"];

const BY_UID = { uid: true } as const;

const LABELS = { uid: true, useLabels: true } as const;

const oneOfEach = async (
  client: ImapFlow,
  range: string,
  choose: typeof newestOf
) => {
  const messages = await client.fetchAll(
    range,
    { flags: true, labels: true, threadId: true },
    BY_UID
  );

  const threads = Arr.groupBy(
    Arr.sort(withInboxLabel(client, messages), bySequence),
    ({ threadId = "" }) => threadId
  );

  return Object.values(threads)
    .map((thread) => choose(thread).uid)
    .join(",");
};

const addLabels = async (
  client: ImapFlow,
  range: string,
  folders: readonly string[]
) => {
  const labels = labelsOf(folders);

  if (labels.length > 0) {
    done(await client.messageFlagsAdd(range, labels, LABELS));
  }
};

const removeLabels = async (
  client: ImapFlow,
  range: string,
  folders: readonly string[]
) => {
  const labels = labelsOf(folders);

  if (labels.length > 0) {
    done(await client.messageFlagsRemove(range, labels, LABELS));
  }
};

const SEEN = [String.raw`\Seen`];
const STARRED = [String.raw`\Flagged`];

const apply = async (
  client: ImapFlow,
  range: string,
  {
    action,
    isExact,
    target,
  }: {
    readonly action: Action;
    readonly isExact: boolean;
    readonly target: string;
  }
) => {
  const move = async () => {
    done(await client.messageMove(range, target, BY_UID));
  };

  await Match.valueTags(action, {
    Delete: async () => {
      done(await client.messageDelete(range, BY_UID));
    },
    File: async ({ add, remove }) => {
      await addLabels(client, range, add);
      await removeLabels(client, range, remove);
    },
    MarkRead: async ({ read }) => {
      done(
        read
          ? await client.messageFlagsAdd(range, SEEN, BY_UID)
          : await client.messageFlagsRemove(
              isExact
                ? range
                : await oneOfEach(client, range, newestReceivedOf),
              SEEN,
              BY_UID
            )
      );
    },
    Restore: move,
    Spam: move,
    Star: async ({ starred }) => {
      done(
        starred
          ? await client.messageFlagsAdd(
              await oneOfEach(client, range, newestOf),
              STARRED,
              BY_UID
            )
          : await client.messageFlagsRemove(range, STARRED, BY_UID)
      );
    },
    Trash: move,
  });
};

const destinationOf = (action: Action) => {
  if (action._tag === "Trash") {
    return "trash";
  }

  if (action._tag === "Spam") {
    return "spam";
  }

  return action._tag === "Restore" && action.folders.includes("inbox")
    ? "inbox"
    : "all";
};

const uidsIn = async (
  client: ImapFlow,
  ids: readonly string[],
  messages: readonly string[] | undefined
) => {
  const uids = await uidsOf(client, ids);

  if (messages === undefined || uids.length === 0) {
    return uids;
  }

  const named = new Set(messages);
  const found = await client.fetchAll(uids.join(","), { uid: true }, BY_UID);

  return found.flatMap(({ emailId = "", uid }) =>
    named.has(emailId) ? [uid] : []
  );
};

const onMessagesOf = (
  client: ImapFlow,
  path: string,
  { ids, messages }: Pick<typeof ConversationChange.Type, "ids" | "messages">,
  use: (range: string) => Promise<void>
) =>
  withMailbox(client, path, async () => {
    await client.noop();

    const uids = await uidsIn(client, ids, messages);

    if (uids.length > 0) {
      await use(uids.join(","));
    }
  });

export const changeConversations = Effect.fn("changeConversations")(
  function* changeConversations(
    connection: Connection,
    { action, folder, ...wanted }: typeof ConversationChange.Type
  ) {
    const { client } = connection;

    const isRefused =
      action._tag === "Delete" && folder !== "spam" && folder !== "trash";

    const source = yield* isRefused
      ? Effect.fail(FolderNotFound.make({}))
      : wholePathOf(connection, folder);

    const target = yield* pathOf(connection, destinationOf(action)).pipe(
      Effect.catch(() => pathOf(connection, "inbox"))
    );

    yield* onMessagesOf(client, source, wanted, async (range) => {
      await apply(client, range, {
        action,
        isExact: wanted.messages !== undefined,
        target,
      });
    });

    if (action._tag === "Restore") {
      const home = yield* wholePathOf(connection, "all");

      yield* onMessagesOf(client, home, wanted, async (range) => {
        await addLabels(client, range, action.folders);
      });
    }
  }
);
