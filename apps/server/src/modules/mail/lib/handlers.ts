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
      connect: Effect.fn("MailHandlers.connect")(function* connect({
        payload,
      }) {
        yield* gmail.check(payload);
        yield* keepAccount(payload);
      }),
      disconnect: () => forgetAccount,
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
