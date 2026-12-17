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
  "abv.bg",
  "aim.com",
  "alice.it",
  "aliceadsl.fr",
  "aliyun.com",
  "arcor.de",
  "argentina.com",
  "att.net",
  "azet.sk",
  "bbox.fr",
  "bellsouth.net",
  "bigpond.com",
  "bk.ru",
  "blu.it",
  "bluewin.ch",
  "bol.com.br",
  "btc.email",
  "btinternet.com",
  "centrum.cz",
  "charter.net",
  "club-internet.fr",
  "comcast.net",
  "cox.net",
  "crazymailing.com",
  "daum.net",
  "duck.com",
  "earthlink.net",
  "email.cz",
  "fastmail.com",
  "fastmail.fm",
  "foxmail.com",
  "free.fr",
  "freemail.hu",
  "freenet.de",
  "giallo.it",
  "gmail.com",
  "googlemail.com",
  "hanmail.net",
  "hey.com",
  "hushmail.com",
  "i.ua",
  "icloud.com",
  "ik.me",
  "interia.pl",
  "internet.ru",
  "inwind.it",
  "iol.it",
  "juno.com",
  "laposte.net",
  "libero.it",
  "list.ru",
  "mac.com",
  "mail.bg",
  "mail.com",
  "mail.ee",
  "mail.ru",
  "mailbox.org",
  "mailfence.com",
  "mailo.com",
  "me.com",
  "msn.com",
  "nate.com",
  "naver.com",
  "netcourrier.com",
  "neuf.fr",
  "ntlworld.com",
  "numericable.fr",
  "o2.pl",
  "onet.pl",
  "orange.fr",
  "pm.me",
  "posteo.de",
  "proton.me",
  "protonmail.com",
  "qq.com",
  "rambler.ru",
  "rediffmail.com",
  "rediffmailpro.com",
  "rocketmail.com",
  "runbox.com",
  "sapo.pt",
  "sbcglobal.net",
  "seznam.cz",
  "sfr.fr",
  "shaw.ca",
  "sina.com",
  "sky.com",
  "skynet.be",
  "sohu.com",
  "startmail.com",
  "supereva.it",
  "sympatico.ca",
  "t-online.de",
  "talktalk.net",
  "telenet.be",
  "terra.com.br",
  "tin.it",
  "tiscali.it",
  "tuta.com",
  "tutanota.com",
  "ukr.net",
  "uol.com.br",
  "verizon.net",
  "virgilio.it",
  "virginmedia.com",
  "vivaldi.net",
  "wanadoo.fr",
  "web.de",
  "wp.pl",
  "xtra.co.nz",
  "yeah.net",
  "ymail.com",
  "ziggo.nl",
]);

const PUBLIC_MAIL_EVERYWHERE =
  /^(?:aol|gmx|hotmail|inbox|live|outlook|yahoo|yandex|zoho)\./u;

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
