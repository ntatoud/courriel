import { Effect, Option } from "effect";
import { HttpApiBuilder } from "effect/http-api";

import { Api } from "@courriel/contracts/api";

import {
  connectedAccount,
  forgetAccount,
  keepAccount,
} from "#/modules/mail/lib/account-cookie.ts";
import { Gmail } from "#/modules/mail/lib/service.ts";

export const MailHandlers = HttpApiBuilder.group(
  Api,
  "mail",
  Effect.fn(function* MailHandlers(handlers) {
    const gmail = yield* Gmail;

    return handlers.handleAll({
      account: Effect.fn("MailHandlers.account")(function* account() {
        const credentials = yield* Effect.option(connectedAccount);

        return {
          email: Option.match(credentials, {
            onNone: () => null,
            onSome: ({ email }) => email,
          }),
        };
      }),
      attachment: Effect.fn("MailHandlers.attachment")(function* attachment({
        params,
        query,
      }) {
        const credentials = yield* connectedAccount;

        return yield* gmail.attachment(credentials, { ...params, ...query });
      }),
      changeConversations: Effect.fn("MailHandlers.changeConversations")(
        function* changeConversations({ payload }) {
          const credentials = yield* connectedAccount;

          yield* gmail.change(credentials, payload);
        }
      ),
      connect: Effect.fn("MailHandlers.connect")(function* connect({
        payload,
      }) {
        yield* gmail.check(payload);
        yield* keepAccount(payload);
      }),
      conversation: Effect.fn("MailHandlers.conversation")(
        function* conversation({ params, query }) {
          const credentials = yield* connectedAccount;

          return yield* gmail.conversation(credentials, {
            ...params,
            ...query,
          });
        }
      ),
      conversations: Effect.fn("MailHandlers.conversations")(
        function* conversations({ query }) {
          const credentials = yield* connectedAccount;

          return yield* gmail.conversations(credentials, query);
        }
      ),
      disconnect: () => forgetAccount,
      folders: Effect.fn("MailHandlers.folders")(function* folders() {
        const credentials = yield* connectedAccount;

        return yield* gmail.folders(credentials);
      }),
      message: Effect.fn("MailHandlers.message")(function* message({ params }) {
        const credentials = yield* connectedAccount;

        return yield* gmail.message(credentials, params.uid);
      }),
      messages: Effect.fn("MailHandlers.messages")(function* messages({
        query,
      }) {
        const credentials = yield* connectedAccount;

        return yield* gmail.messages(credentials, query.page);
      }),
    });
  })
);
