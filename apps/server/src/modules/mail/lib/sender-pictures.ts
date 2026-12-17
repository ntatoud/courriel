import { createHash } from "node:crypto";
import { Resolver } from "node:dns/promises";

import { Cache, Context, Duration, Effect, Exit, Layer, Option } from "effect";
import { HttpServerResponse } from "effect/http";

import { isHarmlessImage } from "@courriel/contracts/mail/harmless-image";

import { dnsServer } from "#/env.ts";
import { HARMLESS_HEADERS } from "#/modules/mail/lib/attachment.ts";
import { brandLogo } from "#/modules/mail/lib/brand-logo.ts";
import { download } from "#/modules/mail/lib/outside.ts";

type Picture = Awaited<ReturnType<typeof download>>;

const DNS_PATIENCE_MS = 1500;
const PATIENCE = "5 seconds";
const KEPT = 500;
const NO_CONTENT = 204;

const A_DAY = 86_400;
const TEN_MINUTES = 600;

const gravatar = async (
  resolver: Resolver,
  address: string,
  signal: AbortSignal
) => {
  const hash = createHash("sha256").update(address).digest("hex");

  const file = await download(
    resolver,
    `https://gravatar.com/avatar/${hash}?d=404&s=96`,
    signal
  );

  return file !== null && isHarmlessImage(file.type) ? file : null;
};

const UNANSWERED = { freshFor: TEN_MINUTES, picture: null };
const NOTHING = { freshFor: A_DAY, picture: null };

// WARNING: a resolver keeps the DNS servers of its creation: one shared by every lookup stops at a change of network.
const openResolver = (server: Option.Option<string>) => {
  const resolver = new Resolver({ timeout: DNS_PATIENCE_MS, tries: 2 });

  if (Option.isSome(server)) {
    resolver.setServers([server.value]);
  }

  return resolver;
};

const remembered = (
  server: Option.Option<string>,
  source: (
    resolver: Resolver,
    key: string,
    signal: AbortSignal
  ) => Promise<Picture>
) =>
  Cache.makeWith(
    (key: string) =>
      Effect.tryPromise(
        async (signal) => await source(openResolver(server), key, signal)
      ).pipe(
        Effect.timeout(PATIENCE),
        Effect.map((picture) => ({ freshFor: A_DAY, picture })),
        Effect.tapCause((cause) =>
          Effect.logDebug("A source of pictures failed", cause)
        ),
        Effect.orElseSucceed(() => UNANSWERED)
      ),
    {
      capacity: KEPT,
      timeToLive: Exit.match({
        onFailure: () => Duration.zero,
        onSuccess: ({ freshFor }) => Duration.seconds(freshFor),
      }),
    }
  );

/** Finds the pictures of senders on the web, in the place of the User's browser: who hosts one never sees it. */
export class SenderPictures extends Context.Service<SenderPictures>()(
  "@courriel/server/SenderPictures",
  {
    make: Effect.gen(function* make() {
      const server = yield* dnsServer;
      const logos = yield* remembered(server, brandLogo);
      const gravatars = yield* remembered(server, gravatar);

      return {
        find: Effect.fn("SenderPictures.find")(function* find({
          address,
          authenticated,
        }: {
          readonly address: string;
          readonly authenticated?: "true";
        }) {
          const domain = address.slice(address.lastIndexOf("@") + 1);

          const logo =
            authenticated === undefined
              ? NOTHING
              : yield* Cache.get(logos, domain);

          const { freshFor, picture } =
            logo.picture === null ? yield* Cache.get(gravatars, address) : logo;

          const headers = {
            ...HARMLESS_HEADERS,
            "cache-control": `private, max-age=${Math.min(freshFor, logo.freshFor)}`,
            "content-disposition": "attachment",
          };

          return picture === null
            ? HttpServerResponse.empty({ headers, status: NO_CONTENT })
            : HttpServerResponse.uint8Array(picture.content, {
                contentType: picture.type,
                headers,
              });
        }),
      };
    }),
  }
) {
  static readonly layer = Layer.effect(SenderPictures, SenderPictures.make);
}
