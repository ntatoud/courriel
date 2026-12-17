import { Effect, Match, Option } from "effect";
import type { FetchMessageObject } from "imapflow";

import { UnsubscribeFailed } from "@courriel/contracts/mail/errors";
import type { UnsubscribeWay } from "@courriel/contracts/mail/unsubscribe-way";

import { withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { wholePathOf } from "#/modules/mail/lib/folders.ts";
import { headerOf } from "#/modules/mail/lib/headers.ts";
import { openResolver, post } from "#/modules/mail/lib/outside.ts";
import { sendMessage } from "#/modules/mail/lib/send.ts";

const PATIENCE = "10 seconds";

const LIST = "list-unsubscribe";
const LIST_POST = "list-unsubscribe-post";

export const UNSUBSCRIBE_HEADERS = [LIST, LIST_POST];

const ONE_CLICK = "List-Unsubscribe=One-Click";

const ONE_ADDRESS = /^[^\s@,;:<>"]+@[^\s@,;:<>"]+$/u;

const decoded = Option.liftThrowable(decodeURIComponent);

const letterOf = (way: string) => {
  if (!/^mailto:/iu.test(way)) {
    return null;
  }

  const [address = "", ...rest] = way.slice("mailto:".length).split("?");
  const query = rest.join("?");
  const fields = new Map<string, string>();

  for (const field of query.split("&")) {
    const [name = "", ...value] = field.split("=");
    const key = name.toLowerCase();

    if (!fields.has(key)) {
      fields.set(key, value.join("="));
    }
  }

  return Option.all({
    address: decoded(address).pipe(
      Option.filter((each) => ONE_ADDRESS.test(each))
    ),
    subject: decoded(fields.get("subject") ?? ""),
    text: decoded(fields.get("body") ?? ""),
  }).pipe(
    Option.map((letter) => ({ _tag: "Mail" as const, ...letter })),
    Option.getOrNull
  );
};

const addressesIn = (header: string) =>
  [...header.matchAll(/<(?<address>[^<>]+)>/gu)].map(({ groups }) =>
    (groups?.address ?? "").replaceAll(/\s/gu, "")
  );

export const isOfList = (message: FetchMessageObject) =>
  headerOf(message, LIST) !== "";

/** The way out of a list that `message` of `folder` offers, addresses included: for the server alone. */
export const wayIn = (message: FetchMessageObject, folder: string) => {
  // WARNING: an answer tells a spammer that someone reads the address.
  if (folder === "spam") {
    return null;
  }

  const addresses = addressesIn(headerOf(message, LIST));

  const url = addresses.find(
    (address) => /^https:/iu.test(address) && URL.canParse(address)
  );

  const isOneClick =
    headerOf(message, LIST_POST).toLowerCase() === ONE_CLICK.toLowerCase();

  if (url !== undefined && isOneClick) {
    return { _tag: "OneClick" as const, url };
  }

  const [letter = null] = addresses.flatMap(
    (address) => letterOf(address) ?? []
  );

  return letter ?? (url === undefined ? null : { _tag: "Page" as const, url });
};

/** What the page may know of a way out of a list: never the address the server is to call or to write to. */
export const shownWay = (way: Way | null) => {
  if (way === null) {
    return null;
  }

  return (
    way._tag === "Page"
      ? { _tag: way._tag, url: new URL(way.url).href }
      : { _tag: way._tag }
  ) satisfies typeof UnsubscribeWay.Type;
};

const wayOf = Effect.fnUntraced(function* wayOf(
  connection: Connection,
  { folder, uid }: { readonly folder: string; readonly uid: number }
) {
  const { client } = connection;

  const message = yield* withMailbox(
    client,
    yield* wholePathOf(connection, folder),
    async () => {
      // WARNING: a mailbox selected before does not tell of the mail that came in since until it is asked.
      await client.noop();

      return await client.fetchOne(
        String(uid),
        { headers: UNSUBSCRIBE_HEADERS },
        { uid: true }
      );
    }
  );

  return message === false ? null : wayIn(message, folder);
});

export type Way = NonNullable<ReturnType<typeof wayIn>>;

const refuse = () => Effect.fail(UnsubscribeFailed.make({}));

const click = (url: string, dns: Option.Option<string>) =>
  Effect.tryPromise(async (signal) => {
    await post(openResolver(dns), url, { body: ONE_CLICK, signal });
  }).pipe(
    Effect.timeout(PATIENCE),
    Effect.tapCause((cause) =>
      Effect.logWarning("A one-click unsubscribe failed", cause)
    ),
    Effect.catch(refuse)
  );

type Account = Pick<
  Parameters<typeof sendMessage>[1],
  "credentials" | "server"
> & { readonly dns: Option.Option<string> };

export const leave = Effect.fn("leave")(function* leave(
  connection: Connection,
  way: Way | null,
  { dns, ...account }: Account
) {
  if (way === null) {
    return yield* refuse();
  }

  return yield* Match.valueTags(way, {
    Mail: ({ address, subject, text }) =>
      sendMessage(connection, {
        ...account,
        message: {
          bcc: [],
          cc: [],
          files: [],
          forwarded: [],
          html: "",
          inReplyTo: null,
          references: [],
          replaces: null,
          subject,
          text,
          to: [{ address, name: "" }],
        },
      }).pipe(
        Effect.catchTags({
          AttachmentNotFound: refuse,
          MessageRefused: refuse,
        })
      ),
    OneClick: ({ url }) => click(url, dns),
    Page: refuse,
  });
});

export const unsubscribe = Effect.fn("unsubscribe")(function* unsubscribe(
  connection: Connection,
  {
    folder,
    uid,
    ...account
  }: Account & { readonly folder: string; readonly uid: number }
) {
  const way = yield* wayOf(connection, { folder, uid });

  return yield* leave(connection, way, account);
});
