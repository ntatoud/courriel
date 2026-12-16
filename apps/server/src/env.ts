import { Config, Schema } from "effect";

const GMAIL_IMAP = "imaps://imap.gmail.com:993";
const IMAPS_PORT = 993;
const IMAP_PORT = 143;

/** Where the mail is read: Gmail, unless `COURRIEL_IMAP_URL` names another server, as a test does. */
export const imapServer = Config.schema(
  Schema.URLFromString,
  "COURRIEL_IMAP_URL"
).pipe(
  Config.withDefault(new URL(GMAIL_IMAP)),
  Config.map(({ hostname, port, protocol }) => {
    const secure = protocol === "imaps:";

    return {
      host: hostname,
      port: Number(port) || (secure ? IMAPS_PORT : IMAP_PORT),
      secure,
    };
  })
);
