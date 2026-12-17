import { Array as Arr, Clock, Effect, Option, Order, Schema } from "effect";
import * as Base64Url from "effect/encoding/Base64Url";
import { HttpEffect, HttpServerRequest, HttpServerResponse } from "effect/http";

import { MailCredentials } from "@courriel/contracts/mail/credentials";
import { MailNotConnected } from "@courriel/contracts/mail/errors";

const LONE = "mail-account";
const PREFIX = `${LONE}.`;

const options = {
  httpOnly: true,
  path: "/",
  sameSite: "strict",
  secure: true,
} as const;

const Value = Schema.fromJsonString(
  Schema.Struct({
    ...MailCredentials.fields,
    since: Schema.Finite.pipe(Schema.withDecodingDefaultKey(Effect.succeed(0))),
  })
);

const decode = Schema.decodeUnknownOption(Value);
const encode = Schema.encodeEffect(Value);

const bySince = Order.mapInput(
  Order.Number,
  ({ since }: typeof Value.Type) => since
);

const nameOf = (email: string) => `${PREFIX}${Base64Url.encode(email)}`;

const cookies = HttpServerRequest.HttpServerRequest.pipe(
  Effect.map((request) => request.cookies)
);

const keptAccounts = cookies.pipe(
  Effect.map((sent) => {
    const own = Object.keys(sent).filter((name) => name.startsWith(PREFIX));

    const kept = [...own, LONE].flatMap((name) =>
      Option.toArray(decode(sent[name]))
    );

    return Arr.sort(
      Arr.dedupeWith(kept, (one, other) => one.email === other.email),
      bySince
    );
  })
);

export const connectedAccounts = keptAccounts.pipe(
  Effect.map((kept) => kept.map(({ email }) => ({ email })))
);

export const connectedAccount = Effect.fn("connectedAccount")(
  function* connectedAccount(account: string) {
    const kept = yield* keptAccounts;
    const found = kept.find(({ email }) => email === account);

    return found === undefined
      ? yield* Effect.fail(MailNotConnected.make({}))
      : MailCredentials.make({
          appPassword: found.appPassword,
          email: found.email,
        });
  }
);

const expire = (name: string) =>
  HttpEffect.appendPreResponseHandler((_request, response) =>
    Effect.orDie(HttpServerResponse.expireCookie(response, name, options))
  );

const forgetLone = Effect.fn("forgetLone")(function* forgetLone(
  account: string
) {
  const { [LONE]: lone } = yield* cookies;

  if (Option.exists(decode(lone), ({ email }) => email === account)) {
    yield* expire(LONE);
  }
});

export const keepAccount = Effect.fn("keepAccount")(function* keepAccount(
  credentials: MailCredentials
) {
  const { appPassword, email } = credentials;
  const kept = yield* keptAccounts;

  const since =
    kept.find((account) => account.email === email)?.since ??
    (yield* Clock.currentTimeMillis);

  const value = yield* Effect.orDie(encode({ appPassword, email, since }));

  yield* forgetLone(email);
  yield* HttpEffect.appendPreResponseHandler((_request, response) =>
    Effect.orDie(
      HttpServerResponse.setCookie(response, nameOf(email), value, {
        ...options,
        maxAge: "365 days",
      })
    )
  );
});

export const forgetAccount = Effect.fn("forgetAccount")(function* forgetAccount(
  account: string
) {
  yield* forgetLone(account);
  yield* expire(nameOf(account));
});
