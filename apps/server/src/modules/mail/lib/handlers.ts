import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";

import { Api } from "@courriel/contracts/api";

import {
  connectedAccount,
  connectedAccounts,
  forgetAccount,
  keepAccount,
} from "#/modules/mail/lib/account-cookie.ts";
import { SenderPictures } from "#/modules/mail/lib/sender-pictures.ts";
import { Gmail } from "#/modules/mail/lib/service.ts";

export const MailHandlers = HttpApiBuilder.group(
  Api,
  "mail",
  Effect.fn(function* MailHandlers(handlers) {
    const gmail = yield* Gmail;
    const pictures = yield* SenderPictures;

    return handlers.handleAll({
      accounts: () => connectedAccounts,
      attachment: Effect.fn("MailHandlers.attachment")(function* attachment({
        params,
        query,
      }) {
        const credentials = yield* connectedAccount(query.account);

        return yield* gmail.attachment(credentials, { ...params, ...query });
      }),
      changeConversations: Effect.fn("MailHandlers.changeConversations")(
        function* changeConversations({ payload, query }) {
          const credentials = yield* connectedAccount(query.account);

          yield* gmail.change(credentials, payload);
        }
      ),
      connect: Effect.fn("MailHandlers.connect")(function* connect({
        payload,
      }) {
        yield* gmail.check(payload);
        yield* keepAccount(payload);
      }),
      contacts: Effect.fn("MailHandlers.contacts")(function* contacts({
        query,
      }) {
        const credentials = yield* connectedAccount(query.account);

        return yield* gmail.contacts(credentials);
      }),
      conversation: Effect.fn("MailHandlers.conversation")(
        function* conversation({ params, query }) {
          const credentials = yield* connectedAccount(query.account);

          return yield* gmail.conversation(credentials, {
            ...params,
            ...query,
          });
        }
      ),
      conversationIds: Effect.fn("MailHandlers.conversationIds")(
        function* conversationIds({ query }) {
          const credentials = yield* connectedAccount(query.account);

          return yield* gmail.conversationIds(credentials, query);
        }
      ),
      conversations: Effect.fn("MailHandlers.conversations")(
        function* conversations({ query }) {
          const credentials = yield* connectedAccount(query.account);

          return yield* gmail.conversations(credentials, query);
        }
      ),
      createLabel: Effect.fn("MailHandlers.createLabel")(function* createLabel({
        payload,
        query,
      }) {
        const credentials = yield* connectedAccount(query.account);

        yield* gmail.createLabel(credentials, payload);
      }),
      deleteLabel: Effect.fn("MailHandlers.deleteLabel")(function* deleteLabel({
        payload,
        query,
      }) {
        const credentials = yield* connectedAccount(query.account);

        yield* gmail.deleteLabel(credentials, payload);
      }),
      discardDraft: Effect.fn("MailHandlers.discardDraft")(
        function* discardDraft({ payload, query }) {
          const credentials = yield* connectedAccount(query.account);

          yield* gmail.discardDraft(credentials, payload.messageId);
        }
      ),
      disconnect: ({ query }) => forgetAccount(query.account),
      endSubscription: Effect.fn("MailHandlers.endSubscription")(
        function* endSubscription({ payload, query }) {
          const credentials = yield* connectedAccount(query.account);

          return yield* gmail.endSubscription(credentials, payload);
        }
      ),
      folders: Effect.fn("MailHandlers.folders")(function* folders({ query }) {
        const credentials = yield* connectedAccount(query.account);

        return yield* gmail.folders(credentials);
      }),
      renameLabel: Effect.fn("MailHandlers.renameLabel")(function* renameLabel({
        payload,
        query,
      }) {
        const credentials = yield* connectedAccount(query.account);

        yield* gmail.renameLabel(credentials, payload);
      }),
      saveDraft: Effect.fn("MailHandlers.saveDraft")(function* saveDraft({
        payload,
        query,
      }) {
        const credentials = yield* connectedAccount(query.account);

        return yield* gmail.saveDraft(credentials, payload);
      }),
      send: Effect.fn("MailHandlers.send")(function* send({ payload, query }) {
        const credentials = yield* connectedAccount(query.account);

        yield* gmail.send(credentials, payload);
      }),
      senderPicture: Effect.fn("MailHandlers.senderPicture")(
        function* senderPicture({ query }) {
          yield* connectedAccount(query.account);

          return yield* pictures.find(query);
        }
      ),
      subscriptions: Effect.fn("MailHandlers.subscriptions")(
        function* subscriptions({ query }) {
          const credentials = yield* connectedAccount(query.account);

          return yield* gmail.subscriptions(credentials, query);
        }
      ),
      unsubscribe: Effect.fn("MailHandlers.unsubscribe")(function* unsubscribe({
        params,
        query,
      }) {
        const credentials = yield* connectedAccount(query.account);

        yield* gmail.unsubscribe(credentials, {
          folder: query.folder,
          uid: params.uid,
        });
      }),
    });
  })
);
