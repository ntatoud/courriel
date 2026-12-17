import { Config, Schema } from "effect";

const GMAIL_IMAP = "imaps://imap.gmail.com:993";
const GMAIL_SMTP = "smtps://smtp.gmail.com:465";

const IMAP_PORT = 143;
const IMAPS_PORT = 993;
const SUBMISSION_PORT = 587;
const SMTPS_PORT = 465;

const PORTS = new Map([
  ["imap:", IMAP_PORT],
  ["imaps:", IMAPS_PORT],
  ["smtp:", SUBMISSION_PORT],
  ["smtps:", SMTPS_PORT],
]);

const mailServer = (variable: string, gmail: string) =>
  Config.schema(Schema.URLFromString, variable).pipe(
    Config.withDefault(new URL(gmail)),
    Config.map(({ hostname, port, protocol }) => ({
      host: hostname,
      port: Number(port) || (PORTS.get(protocol) ?? 0),
      secure: protocol.endsWith("s:"),
    }))
  );

/** Where the mail is read: Gmail, unless `COURRIEL_IMAP_URL` names another server, as a test does. */
export const imapServer = mailServer("COURRIEL_IMAP_URL", GMAIL_IMAP);

/** Where the mail is sent from: Gmail, unless `COURRIEL_SMTP_URL` names another server, as a test does. */
export const smtpServer = mailServer("COURRIEL_SMTP_URL", GMAIL_SMTP);

/** Who resolves the hosts the senders name, of their pictures or to unsubscribe: the system's server, unless `COURRIEL_DNS_SERVER` names another, as a test does. */
export const dnsServer = Config.schema(
  Schema.String,
  "COURRIEL_DNS_SERVER"
).pipe(Config.option);
