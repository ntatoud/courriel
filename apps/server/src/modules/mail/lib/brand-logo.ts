import type { Resolver } from "node:dns/promises";

import { Predicate } from "effect";
import { getDomain } from "tldts";

import { download } from "#/modules/mail/lib/outside.ts";

const SVG = "image/svg+xml";
const RECORD = /^v=BIMI1\s*(?:;|$)/iu;
const LOGO = /;\s*l\s*=\s*(?<address>[^\s;]+)/iu;

const PUBLIC_MAIL = new Set([
  "126.com",
  "163.com",
  "bbox.fr",
  "fastmail.com",
  "free.fr",
  "gmail.com",
  "googlemail.com",
  "hey.com",
  "icloud.com",
  "laposte.net",
  "mac.com",
  "mail.com",
  "mail.ru",
  "me.com",
  "msn.com",
  "naver.com",
  "neuf.fr",
  "numericable.fr",
  "orange.fr",
  "pm.me",
  "proton.me",
  "protonmail.com",
  "qq.com",
  "rocketmail.com",
  "sfr.fr",
  "tuta.com",
  "tutanota.com",
  "wanadoo.fr",
  "web.de",
  "ymail.com",
]);

const PUBLIC_MAIL_EVERYWHERE =
  /^(?:aol|gmx|hotmail|live|outlook|yahoo|yandex|zoho)\./u;

const isPublicMail = (domain: string) =>
  PUBLIC_MAIL.has(domain) || PUBLIC_MAIL_EVERYWHERE.test(domain);

const NO_RECORD = new Set<unknown>(["ENODATA", "ENOTFOUND"]);

const recordOf = async (resolver: Resolver, domain: string) => {
  try {
    const records = await resolver.resolveTxt(`default._bimi.${domain}`);

    return (
      records
        .map((parts) => parts.join(""))
        .find((each) => RECORD.test(each)) ?? null
    );
  } catch (error) {
    if (Predicate.hasProperty(error, "code") && NO_RECORD.has(error.code)) {
      return null;
    }

    throw error;
  }
};

/** The logo a domain publishes for its mail (BIMI), else the one of the organization it belongs to. */
export const brandLogo = async (
  resolver: Resolver,
  domain: string,
  signal: AbortSignal
) => {
  const organization = getDomain(domain, { allowPrivateDomains: true });

  if (organization === null || isPublicMail(organization)) {
    return null;
  }

  const record =
    (await recordOf(resolver, domain)) ??
    (organization === domain ? null : await recordOf(resolver, organization));

  const address = LOGO.exec(record ?? "")?.groups?.address;

  const file =
    address === undefined ? null : await download(resolver, address, signal);

  return file?.type.toLowerCase() === SVG ? file : null;
};
