import { Resolver } from "node:dns/promises";
import { once } from "node:events";
import { IncomingMessage } from "node:http";
import type { ClientRequest } from "node:http";
import https from "node:https";
import { BlockList, isIP, isIPv4 } from "node:net";
import type { LookupFunction } from "node:net";

import { Option } from "effect";
import { constVoid } from "effect/Function";

const DNS_PATIENCE_MS = 1500;

const MAX_BYTES = 100_000;
const MAX_REDIRECTS = 3;

const COMPRESSED = /br|compress|deflate|gzip|zstd/iu;

const OK = 200;
const REDIRECTS_FROM = 300;
const ERRORS_FROM = 400;
const NOT_FOUND = 404;
const GONE = 410;

const NOT_PUBLIC = [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.88.99.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/4",
  "240.0.0.0/4",
  "2001::/23",
  "2001:db8::/32",
  "2002::/16",
  "3fff::/20",
];

const familyOf = (address: string) => (isIPv4(address) ? "ipv4" : "ipv6");

const networks = (ranges: readonly string[]) => {
  const list = new BlockList();

  for (const range of ranges) {
    const [address = "", prefix] = range.split("/");
    list.addSubnet(address, Number(prefix), familyOf(address));
  }

  return list;
};

const notPublic = networks(NOT_PUBLIC);
const global = networks(["0.0.0.0/0", "2000::/3"]);

const isPublic = (address: string) =>
  global.check(address, familyOf(address)) &&
  !notPublic.check(address, familyOf(address));

// WARNING: a resolver keeps the DNS servers of its creation: one shared by every lookup stops at a change of network.
export const openResolver = (server: Option.Option<string>) => {
  const resolver = new Resolver({ timeout: DNS_PATIENCE_MS, tries: 2 });

  if (Option.isSome(server)) {
    resolver.setServers([server.value]);
  }

  return resolver;
};

const publicAddressesOf = async (resolver: Resolver, hostname: string) => {
  const found = await Promise.allSettled([
    resolver.resolve4(hostname),
    resolver.resolve6(hostname),
  ]);

  return found.flatMap((each) =>
    each.status === "fulfilled" ? each.value.filter(isPublic) : []
  );
};

const hasPlainName = ({ hostname, port, protocol }: URL) =>
  protocol === "https:" &&
  port === "" &&
  isIP(hostname.replaceAll(/[[\]]/gu, "")) === 0;

const openPublic = async (
  resolver: Resolver,
  url: URL,
  { body, signal }: { readonly body?: string; readonly signal: AbortSignal }
) => {
  const addresses = hasPlainName(url)
    ? await publicAddressesOf(resolver, url.hostname)
    : [];

  const [first] = addresses;

  if (first === undefined) {
    throw new Error(`${url.origin} is not a public https host`);
  }

  // WARNING: the connection takes the addresses checked above: looked up again, the name could lead to a private one.
  const lookup: LookupFunction = (_hostname, { all }, answer) => {
    if (all === true) {
      answer(
        null,
        addresses.map((address) => ({ address, family: isIP(address) }))
      );
    } else {
      answer(null, first, isIP(first));
    }
  };

  const request = https.request(url, {
    agent: false,
    headers: {
      "user-agent": "Courriel",
      ...(body !== undefined && {
        "content-length": Buffer.byteLength(body),
        "content-type": "application/x-www-form-urlencoded",
      }),
    },
    lookup,
    method: body === undefined ? "GET" : "POST",
    signal,
  });

  return request.end(body);
};

const contentOf = async (response: IncomingMessage) => {
  if (COMPRESSED.test(response.headers["content-encoding"] ?? "")) {
    throw new Error("The file is compressed, which was not asked for");
  }

  const chunks: Uint8Array[] = [];
  let size = 0;

  for await (const chunk of response) {
    const bytes = Buffer.from(chunk);
    size += bytes.length;

    if (size > MAX_BYTES) {
      throw new Error("The file is too large");
    }

    chunks.push(bytes);
  }

  return {
    content: Buffer.concat(chunks),
    type: response.headers["content-type"]?.split(";")[0]?.trim() ?? "",
  };
};

const responseOf = async (request: ClientRequest, signal: AbortSignal) => {
  // WARNING: without a listener, a connection that drops after the answer began throws out of the process.
  request.on("error", constVoid);

  const answered: readonly unknown[] = await once(request, "response", {
    signal,
  });

  const [response] = answered;

  if (!(response instanceof IncomingMessage)) {
    throw new TypeError("The host answered nothing");
  }

  return response;
};

/**
 * The file at `address`, which someone outside chose: small, over https, from a public host, redirects included.
 * `null` when the host has none; it throws when the host does not answer as it should.
 */
export const download = async (
  resolver: Resolver,
  address: string | URL,
  signal: AbortSignal,
  redirectsLeft = MAX_REDIRECTS
): Promise<Awaited<ReturnType<typeof contentOf>> | null> => {
  const url = new URL(address);
  const request = await openPublic(resolver, url, { signal });

  try {
    const response = await responseOf(request, signal);
    const { headers, statusCode = 0 } = response;

    if (statusCode === NOT_FOUND || statusCode === GONE) {
      return null;
    }

    if (statusCode === OK) {
      return await contentOf(response);
    }

    const isRedirect = statusCode >= REDIRECTS_FROM && statusCode < ERRORS_FROM;

    if (!isRedirect || redirectsLeft === 0) {
      throw new Error(`${url.host} answered ${statusCode}`);
    }

    return await download(
      resolver,
      new URL(headers.location ?? "", url),
      signal,
      redirectsLeft - 1
    );
  } finally {
    request.destroy();
  }
};

/**
 * Posts a form to `address`, which someone outside chose: over https, to a public host, with nothing of the User. It
 * reads nothing of the answer but its status, and throws unless that is a success: a redirect is none.
 */
export const post = async (
  resolver: Resolver,
  address: string,
  form: { readonly body: string; readonly signal: AbortSignal }
) => {
  const url = new URL(address);
  const request = await openPublic(resolver, url, form);

  try {
    const { statusCode = 0 } = await responseOf(request, form.signal);

    if (statusCode < OK || statusCode >= REDIRECTS_FROM) {
      throw new Error(`${url.host} answered ${statusCode}`);
    }
  } finally {
    request.destroy();
  }
};
