import { startImapServer } from "#/test/gmail/imap-server.ts";
import { startSmtpServer } from "#/test/gmail/smtp-server.ts";
import { mailStore } from "#/test/gmail/store.ts";

import {
  DEMO_EMAIL,
  DEMO_LABELS,
  DEMO_WORK_EMAIL,
  DEMO_WORK_LABELS,
  demoMail,
  demoWorkMail,
} from "./demo-mail.ts";

const IMAP_PORT = 1143;
const SMTP_PORT = 1025;

const start = async () => {
  const now = new Date();

  const stores = new Map([
    [DEMO_EMAIL, mailStore(demoMail(now), DEMO_LABELS)],
    [DEMO_WORK_EMAIL, mailStore(demoWorkMail(now), DEMO_WORK_LABELS)],
  ]);

  const logIn = (user: string) => ({ store: stores.get(user) ?? null });

  const [imap, smtp] = await Promise.all([
    startImapServer(logIn, IMAP_PORT),
    startSmtpServer(logIn, SMTP_PORT),
  ]);

  process.stdout.write(
    `Demo Gmail ready. Run the web app with COURRIEL_IMAP_URL=${imap.url} COURRIEL_SMTP_URL=${smtp.url}, then connect ${[...stores.keys()].join(" or ")} with any 16 letters.\n`
  );
};

await start();
