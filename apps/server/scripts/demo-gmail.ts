import { startImapServer } from "#/test/gmail/imap-server.ts";
import { mailStore } from "#/test/gmail/store.ts";

import { DEMO_EMAIL, DEMO_LABELS, demoMail } from "./demo-mail.ts";

const IMAP_PORT = 1143;

const start = async () => {
  const { url } = await startImapServer(
    mailStore(demoMail(new Date()), DEMO_LABELS),
    { logIn: (user) => user === DEMO_EMAIL, port: IMAP_PORT }
  );

  process.stdout.write(
    `Demo Gmail ready. Run the web app with COURRIEL_IMAP_URL=${url}, then connect ${DEMO_EMAIL} with any 16 letters.\n`
  );
};

await start();
