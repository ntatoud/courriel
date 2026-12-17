import { Array as Arr, Effect, Order } from "effect";

import { FolderNotFound } from "@courriel/contracts/mail/errors";
import {
  Folder,
  FOLDER_ROLES,
  labelFolder,
  labelOf,
} from "@courriel/contracts/mail/folder";
import type { FolderRole } from "@courriel/contracts/mail/folder";

import { attempt, roleOf } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";

const isRole = (id: string): id is FolderRole =>
  FOLDER_ROLES.some((role) => role === id);

const byRole = Order.mapInput(Order.Number, ({ role }: Folder) =>
  role === null ? FOLDER_ROLES.length : FOLDER_ROLES.indexOf(role)
);

export const listFolders = ({ client }: Connection) =>
  attempt(async () => {
    const mailboxes = await client.list({
      statusQuery: { messages: true, unseen: true },
    });

    const folders = mailboxes.flatMap((mailbox) => {
      const role = roleOf(mailbox);

      return mailbox.flags.has(String.raw`\Noselect`)
        ? []
        : [
            Folder.make({
              id: role ?? labelFolder(mailbox.path),
              name: mailbox.path,
              role,
              total: mailbox.status?.messages ?? 0,
              unread: mailbox.status?.unseen ?? 0,
            }),
          ];
    });

    return Arr.sort(folders, byRole);
  });

/** The mailbox of a folder. An account may hide one from IMAP: its messages are then out of reach. */
export const pathOf = Effect.fnUntraced(function* pathOf(
  { paths }: Connection,
  folder: string
) {
  const path = isRole(folder) ? paths[folder] : labelOf(folder);

  return path ?? (yield* Effect.fail(FolderNotFound.make({})));
});

/**
 * The mailbox that holds whole conversations seen from a folder: the one of every message, which leaves out Spam and
 * Trash, each whole on its own. An account that hides it from IMAP falls back to its inbox.
 */
export const wholePathOf = (connection: Connection, folder: string) =>
  folder === "spam" || folder === "trash"
    ? pathOf(connection, folder)
    : pathOf(connection, "all").pipe(
        Effect.catch(() => pathOf(connection, "inbox"))
      );

const LABEL_ROLES = new Map<string, FolderRole>([
  [String.raw`\Draft`, "drafts"],
  [String.raw`\Important`, "important"],
  [String.raw`\Inbox`, "inbox"],
  [String.raw`\Sent`, "sent"],
  [String.raw`\Starred`, "starred"],
]);

const ROLE_LABELS = new Map([
  ["important", String.raw`\Important`],
  ["inbox", String.raw`\Inbox`],
]);

export const foldersOf = (labels: Iterable<string>) => [
  ...new Set(
    [...labels].map((label) => LABEL_ROLES.get(label) ?? labelFolder(label))
  ),
];

/** The labels that put a message in folders, without those of the folders Gmail fills itself (Sent, Drafts). */
export const labelsOf = (folders: readonly string[]) =>
  folders.flatMap((folder) => labelOf(folder) ?? ROLE_LABELS.get(folder) ?? []);
