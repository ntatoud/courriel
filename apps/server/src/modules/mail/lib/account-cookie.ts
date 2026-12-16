import { Effect, Schema } from "effect";
import { HttpEffect, HttpServerRequest, HttpServerResponse } from "effect/http";

import { MailCredentials } from "@courriel/contracts/mail/credentials";
import { MailNotConnected } from "@courriel/contracts/mail/errors";

const NAME = "mail-account";

const options = {
  httpOnly: true,
  path: "/",
  sameSite: "strict",
  secure: true,
} as const;

const Value = Schema.fromJsonString(MailCredentials);

const encode = Schema.encodeEffect(Value);

export const connectedAccount = HttpServerRequest.schemaCookies(
  Schema.Struct({ [NAME]: Value })
).pipe(
  Effect.map((cookies) => cookies[NAME]),
  Effect.mapError(() => MailNotConnected.make({}))
);

export const keepAccount = Effect.fn("keepAccount")(function* keepAccount(
  credentials: MailCredentials
) {
  const value = yield* Effect.orDie(encode(credentials));

  yield* HttpEffect.appendPreResponseHandler((_request, response) =>
    Effect.orDie(
      HttpServerResponse.setCookie(response, NAME, value, {
        ...options,
        maxAge: "365 days",
      })
    )
  );
});

export const forgetAccount = HttpEffect.appendPreResponseHandler(
  (_request, response) =>
    Effect.orDie(HttpServerResponse.expireCookie(response, NAME, options))
);
