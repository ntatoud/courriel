import { afterAll } from "vite-plus/test";

import { startImapServer } from "#/test/gmail/imap-server.ts";
import { startSmtpServer } from "#/test/gmail/smtp-server.ts";
import { mailStore } from "#/test/gmail/store.ts";
import type { Seed } from "#/test/gmail/store.ts";

/**
 * A Gmail account on this machine, stopped after the file's tests. `messages` go from the oldest, `labels` are those of
 * the User, and `logins` counts the accepted ones.
 */
export const fakeGmail = async ({
  email,
  labels = [],
  messages,
  password,
}: {
  readonly email: string;
  readonly labels?: readonly string[];
  readonly messages: readonly Seed[];
  readonly password: string;
}) => {
  const stats = { logins: 0 };
  const store = mailStore(messages, labels);

  const isKnown = (user: string, given: string) =>
    user === email && given === password;

  const imap = await startImapServer(store, {
    logIn: (user, given) => {
      const isAccepted = isKnown(user, given);
      stats.logins += isAccepted ? 1 : 0;

      return isAccepted;
    },
  });

  const smtp = await startSmtpServer(store, { logIn: isKnown });

  afterAll(() => {
    imap.stop();
    smtp.stop();
  });

  return {
    env: { COURRIEL_IMAP_URL: imap.url, COURRIEL_SMTP_URL: smtp.url },
    stats,
    store,
  };
};
