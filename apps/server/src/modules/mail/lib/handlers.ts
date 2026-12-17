import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";

import { Api } from "@courriel/contracts/api";
import type { MailCredentials } from "@courriel/contracts/mail/credentials";

import {
  connectedAccount,
  connectedAccounts,
  forgetAccount,
  keepAccount,
} from "#/modules/mail/lib/account-cookie.ts";
import { readAttachment } from "#/modules/mail/lib/attachment.ts";
import { listContacts } from "#/modules/mail/lib/contacts.ts";
import { changeConversations } from "#/modules/mail/lib/conversation-change.ts";
import { listConversationIds } from "#/modules/mail/lib/conversation-ids.ts";
import { listConversations } from "#/modules/mail/lib/conversation-list.ts";
import { readConversation } from "#/modules/mail/lib/conversation-read.ts";
import { discardDraft, saveDraft } from "#/modules/mail/lib/draft.ts";
import { runFilters } from "#/modules/mail/lib/filters.ts";
import { listFolders } from "#/modules/mail/lib/folders.ts";
import {
  createLabel,
  deleteLabel,
  renameLabel,
} from "#/modules/mail/lib/labels.ts";
import { sendMessage } from "#/modules/mail/lib/send.ts";
import { SenderPictures } from "#/modules/mail/lib/sender-pictures.ts";
import { Gmail } from "#/modules/mail/lib/service.ts";
import {
  endSubscription,
  listSubscriptions,
} from "#/modules/mail/lib/subscriptions.ts";
import { unsubscribe } from "#/modules/mail/lib/unsubscribe.ts";

const onAccount = <Answer, Failure, Requirements>(
  account: string,
  use: (
    credentials: MailCredentials
  ) => Effect.Effect<Answer, Failure, Requirements>
) => Effect.flatMap(connectedAccount(account), use);

export const MailHandlers = HttpApiBuilder.group(
  Api,
  "mail",
  Effect.fn(function* MailHandlers(handlers) {
    const { browse, download, open, read, smtp, sortLists, write } =
      yield* Gmail;

    const pictures = yield* SenderPictures;

    return handlers.handleAll({
      accounts: () => connectedAccounts,
      attachment: ({ params, query }) =>
        onAccount(query.account, (credentials) =>
          download(credentials, (files) =>
            readAttachment(files, { ...params, ...query })
          )
        ),
      changeConversations: ({ payload, query }) =>
        onAccount(query.account, (credentials) =>
          read(credentials, (reading) => changeConversations(reading, payload))
        ),
      connect: Effect.fn("MailHandlers.connect")(function* connect({
        payload,
      }) {
        yield* read(payload, () => Effect.void);
        yield* keepAccount(payload);
      }),
      contacts: ({ query }) =>
        onAccount(query.account, (credentials) =>
          write(credentials, listContacts)
        ),
      conversation: ({ params, query }) =>
        onAccount(query.account, (credentials) =>
          open(credentials, (opening) =>
            readConversation(opening, { ...params, ...query })
          )
        ),
      conversationIds: ({ query }) =>
        onAccount(query.account, (credentials) =>
          write(credentials, (writing) => listConversationIds(writing, query))
        ),
      conversations: ({ query: { background, ...query } }) =>
        onAccount(query.account, (credentials) =>
          browse(credentials, (browsing) =>
            background === undefined
              ? read(credentials, (reading) =>
                  listConversations({ browsing, reading }, query)
                )
              : listConversations({ browsing, reading: browsing }, query)
          )
        ),
      createLabel: ({ payload, query }) =>
        onAccount(query.account, (credentials) =>
          read(credentials, (reading) => createLabel(reading, payload))
        ),
      deleteLabel: ({ payload, query }) =>
        onAccount(query.account, (credentials) =>
          read(credentials, (reading) => deleteLabel(reading, payload))
        ),
      discardDraft: ({ payload, query }) =>
        onAccount(query.account, (credentials) =>
          read(credentials, (reading) =>
            discardDraft(reading, payload.messageId)
          )
        ),
      disconnect: ({ query }) => forgetAccount(query.account),
      endSubscription: ({ payload, query }) =>
        onAccount(query.account, (credentials) =>
          sortLists(credentials, (sorting) =>
            endSubscription(sorting, { credentials, ...smtp, ...payload })
          )
        ),
      folders: ({ query }) =>
        onAccount(query.account, (credentials) =>
          browse(credentials, listFolders)
        ),
      renameLabel: ({ payload, query }) =>
        onAccount(query.account, (credentials) =>
          read(credentials, (reading) => renameLabel(reading, payload))
        ),
      runFilters: ({ payload, query }) =>
        onAccount(query.account, (credentials) =>
          write(credentials, (writing) => runFilters(writing, payload))
        ),
      saveDraft: ({ payload, query }) =>
        onAccount(query.account, (credentials) =>
          write(credentials, (writing) =>
            saveDraft(writing, { from: credentials.email, message: payload })
          )
        ),
      send: ({ payload, query }) =>
        onAccount(query.account, (credentials) =>
          write(credentials, (writing) =>
            sendMessage(writing, {
              credentials,
              message: payload,
              server: smtp.server,
            })
          )
        ),
      senderPicture: ({ query }) =>
        Effect.andThen(connectedAccount(query.account), pictures.find(query)),
      subscriptions: ({ query }) =>
        onAccount(query.account, (credentials) =>
          sortLists(credentials, (sorting) => listSubscriptions(sorting, query))
        ),
      unsubscribe: ({ params, query }) =>
        onAccount(query.account, (credentials) =>
          write(credentials, (writing) =>
            unsubscribe(writing, {
              credentials,
              ...smtp,
              folder: query.folder,
              uid: params.uid,
            })
          )
        ),
    });
  })
);
