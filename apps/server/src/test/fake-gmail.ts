import { afterAll } from "vite-plus/test";

import { startImapServer } from "#/test/gmail/imap-server.ts";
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

  const { stop, url } = await startImapServer(store, {
    logIn: (user, given) => {
      const isAccepted = user === email && given === password;
      stats.logins += isAccepted ? 1 : 0;

      return isAccepted;
    },
  });

  afterAll(stop);

  return { stats, store, url };
};
