import { startImapServer } from "#/test/gmail/imap-server.ts";
import { startSmtpServer } from "#/test/gmail/smtp-server.ts";
import { mailStore } from "#/test/gmail/store.ts";

import { DEMO_EMAIL, DEMO_LABELS, demoMail } from "./demo-mail.ts";

const IMAP_PORT = 1143;
const SMTP_PORT = 1025;

const logIn = (user: string) => user === DEMO_EMAIL;

const start = async () => {
  const store = mailStore(demoMail(new Date()), DEMO_LABELS);

  const [imap, smtp] = await Promise.all([
    startImapServer(store, { logIn, port: IMAP_PORT }),
    startSmtpServer(store, { logIn, port: SMTP_PORT }),
  ]);

  process.stdout.write(
    `Demo Gmail ready. Run the web app with COURRIEL_IMAP_URL=${imap.url} COURRIEL_SMTP_URL=${smtp.url}, then connect ${DEMO_EMAIL} with any 16 letters.\n`
  );
};

await start();
