import { Context, Effect, Layer, RcMap } from "effect";

import type { MailCredentials } from "@courriel/contracts/mail/credentials";
import { MailUnreachable } from "@courriel/contracts/mail/errors";
import type { OutgoingMessage } from "@courriel/contracts/mail/outgoing-message";
import type { SubscriptionEnd } from "@courriel/contracts/mail/subscription-end";

import { dnsServer, imapServer, smtpServer } from "#/env.ts";
import { readAttachment } from "#/modules/mail/lib/attachment.ts";
import { openAccount } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { listContacts } from "#/modules/mail/lib/contacts.ts";
import { changeConversations } from "#/modules/mail/lib/conversation-change.ts";
import { listConversationIds } from "#/modules/mail/lib/conversation-ids.ts";
import { listConversations } from "#/modules/mail/lib/conversation-list.ts";
import { readConversation } from "#/modules/mail/lib/conversation-read.ts";
import { discardDraft, saveDraft } from "#/modules/mail/lib/draft.ts";
import { listFolders } from "#/modules/mail/lib/folders.ts";
import {
  createLabel,
  deleteLabel,
  renameLabel,
} from "#/modules/mail/lib/labels.ts";
import { sendMessage } from "#/modules/mail/lib/send.ts";
import {
  endSubscription,
  listSubscriptions,
} from "#/modules/mail/lib/subscriptions.ts";
import { unsubscribe } from "#/modules/mail/lib/unsubscribe.ts";

type Lane = "browsing" | "files" | "reading" | "subscriptions" | "writing";

const PATIENCE = {
  browsing: "20 seconds",
  files: "3 minutes",
  reading: "20 seconds",
  subscriptions: "4 minutes",
  writing: "3 minutes",
} as const;

const DROPPED = new Set([
  "MailCredentialsRefused",
  "MailNotMoved",
  "MailUnreachable",
]);

type Use<Answer, Failure> = (
  connection: Connection
) => Effect.Effect<Answer, Failure>;

/**
 * Reads and files the mail of a Gmail account over IMAP, and sends it over SMTP. Browsing a folder, reading
 * conversations, downloading files, writing and looking for subscriptions go over a connection each, so none waits for
 * the files of another.
 */
export class Gmail extends Context.Service<Gmail>()("@courriel/server/Gmail", {
  make: Effect.gen(function* make() {
    const server = yield* imapServer;
    const sender = yield* smtpServer;
    const dns = yield* dnsServer;

    const connections = yield* RcMap.make({
      idleTimeToLive: "5 minutes",
      lookup: ({ credentials }: { credentials: MailCredentials; lane: Lane }) =>
        openAccount(server, credentials),
    });

    const over =
      (lane: Lane) =>
      <Answer, Failure extends { readonly _tag: string }>(
        credentials: MailCredentials,
        use: Use<Answer, Failure>
      ) =>
        RcMap.get(connections, { credentials, lane }).pipe(
          Effect.flatMap(use),
          Effect.scoped,
          Effect.timeoutOrElse({
            duration: PATIENCE[lane],
            orElse: () => Effect.fail(MailUnreachable.make({})),
          }),
          // WARNING: the map keeps a failed or dropped connection until it idles out: every later read would fail with it.
          Effect.tapError(({ _tag }) =>
            DROPPED.has(_tag)
              ? RcMap.invalidate(connections, { credentials, lane })
              : Effect.void
          )
        );

    const browse = over("browsing");
    const download = over("files");
    const read = over("reading");
    const sortLists = over("subscriptions");
    const write = over("writing");

    return {
      attachment: (
        credentials: MailCredentials,
        wanted: Parameters<typeof readAttachment>[1]
      ) =>
        download(credentials, (downloading) =>
          readAttachment(downloading, wanted)
        ),
      change: (
        credentials: MailCredentials,
        wanted: Parameters<typeof changeConversations>[1]
      ) => read(credentials, (reading) => changeConversations(reading, wanted)),
      check: (credentials: MailCredentials) =>
        read(credentials, () => Effect.void),
      contacts: (credentials: MailCredentials) =>
        write(credentials, listContacts),
      conversation: (
        credentials: MailCredentials,
        wanted: Parameters<typeof readConversation>[1]
      ) => read(credentials, (reading) => readConversation(reading, wanted)),
      conversationIds: (
        credentials: MailCredentials,
        wanted: Parameters<typeof listConversationIds>[1]
      ) =>
        write(credentials, (writing) => listConversationIds(writing, wanted)),
      conversations: (
        credentials: MailCredentials,
        {
          background,
          ...wanted
        }: Parameters<typeof listConversations>[1] & {
          readonly background?: "true";
        }
      ) =>
        browse(credentials, (browsing) =>
          background === undefined
            ? read(credentials, (reading) =>
                listConversations({ browsing, reading }, wanted)
              )
            : listConversations({ browsing, reading: browsing }, wanted)
        ),
      createLabel: (
        credentials: MailCredentials,
        label: Parameters<typeof createLabel>[1]
      ) => read(credentials, (reading) => createLabel(reading, label)),
      deleteLabel: (
        credentials: MailCredentials,
        label: Parameters<typeof deleteLabel>[1]
      ) => read(credentials, (reading) => deleteLabel(reading, label)),
      discardDraft: (credentials: MailCredentials, messageId: string) =>
        read(credentials, (reading) => discardDraft(reading, messageId)),
      endSubscription: (
        credentials: MailCredentials,
        wanted: typeof SubscriptionEnd.Type
      ) =>
        sortLists(credentials, (sorting) =>
          endSubscription(sorting, {
            credentials,
            dns,
            server: sender,
            ...wanted,
          })
        ),
      folders: (credentials: MailCredentials) =>
        browse(credentials, listFolders),
      renameLabel: (
        credentials: MailCredentials,
        change: Parameters<typeof renameLabel>[1]
      ) => read(credentials, (reading) => renameLabel(reading, change)),
      saveDraft: (
        credentials: MailCredentials,
        message: typeof OutgoingMessage.Type
      ) =>
        write(credentials, (writing) =>
          saveDraft(writing, { from: credentials.email, message })
        ),
      send: (
        credentials: MailCredentials,
        message: typeof OutgoingMessage.Type
      ) =>
        write(credentials, (writing) =>
          sendMessage(writing, { credentials, message, server: sender })
        ),
      subscriptions: (
        credentials: MailCredentials,
        wanted: Parameters<typeof listSubscriptions>[1]
      ) =>
        sortLists(credentials, (sorting) => listSubscriptions(sorting, wanted)),
      unsubscribe: (
        credentials: MailCredentials,
        wanted: { readonly folder: string; readonly uid: number }
      ) =>
        write(credentials, (writing) =>
          unsubscribe(writing, { credentials, dns, server: sender, ...wanted })
        ),
    };
  }),
}) {
  static readonly layer = Layer.effect(Gmail, Gmail.make);
}
