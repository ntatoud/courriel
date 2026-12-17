import { afterAll } from "vite-plus/test";

import { startImapServer } from "#/test/gmail/imap-server.ts";
import { startSmtpServer } from "#/test/gmail/smtp-server.ts";
import { mailStore } from "#/test/gmail/store.ts";
import type { Seed } from "#/test/gmail/store.ts";

interface Account {
  readonly email: string;
  readonly labels?: readonly string[];
  readonly messages: readonly Seed[];
  readonly password: string;
}

/**
 * Gmail on this machine with `accounts`, stopped after the file's tests. `messages` go from the oldest, `labels` are
 * those of the User, and `logins` counts the IMAP ones accepted, by address.
 */
export const fakeGmail = async (accounts: readonly Account[]) => {
  const logins = new Map<string, number>();

  const known = accounts.map(({ email, labels = [], messages, password }) => ({
    email,
    password,
    store: mailStore(messages, labels),
  }));

  const open = (user: string, given: string) =>
    known.find(({ email, password }) => user === email && given === password)
      ?.store ?? null;

  const imap = await startImapServer((user, given) => {
    const store = open(user, given);

    if (store !== null) {
      logins.set(user, (logins.get(user) ?? 0) + 1);
    }

    return store;
  });

  const smtp = await startSmtpServer(open);

  afterAll(() => {
    imap.stop();
    smtp.stop();
  });

  return {
    env: { COURRIEL_IMAP_URL: imap.url, COURRIEL_SMTP_URL: smtp.url },
    logins,
  };
};
