import { afterAll } from "vite-plus/test";

import { startImapServer } from "#/test/gmail/imap-server.ts";
import { startSmtpServer } from "#/test/gmail/smtp-server.ts";
import { mailStore } from "#/test/gmail/store.ts";
import type { Categories, Quirks, Seed } from "#/test/gmail/store.ts";

interface Account {
  /** What a `category:` search does: finds what Gmail sorted there, finds everything, or fails. */
  readonly categories?: Categories;
  readonly email: string;
  readonly hidden?: readonly string[];
  readonly labels?: readonly string[];
  readonly messages: readonly Seed[];
  readonly password: string;
  readonly quirks?: Quirks;
  readonly refusal?: { readonly imap?: string; readonly smtp?: string };
}

/**
 * Gmail on this machine with `accounts`, stopped after the file's tests. `messages` go from the oldest, `labels` are
 * those of the User, and `logins` counts the IMAP ones accepted, by address.
 */
export const fakeGmail = async (accounts: readonly Account[]) => {
  const logins = new Map<string, number>();

  const known = accounts.map(
    ({
      categories,
      email,
      hidden,
      labels = [],
      messages,
      password,
      quirks,
      refusal = {},
    }) => ({
      email,
      password,
      refusal,
      store: mailStore(messages, labels, { categories, hidden, ...quirks }),
    })
  );

  const open = (protocol: "imap" | "smtp", user: string, given: string) => {
    const found = known.find(
      ({ email, password }) => user === email && given === password
    );

    return {
      refusal: found?.refusal[protocol],
      store: found?.store ?? null,
    };
  };

  const imap = await startImapServer((user, given) => {
    const opened = open("imap", user, given);

    if (opened.store !== null && opened.refusal === undefined) {
      logins.set(user, (logins.get(user) ?? 0) + 1);
    }

    return opened;
  });

  const smtp = await startSmtpServer((user, given) =>
    open("smtp", user, given)
  );

  afterAll(() => {
    imap.stop();
    smtp.stop();
  });

  return {
    env: { COURRIEL_IMAP_URL: imap.url, COURRIEL_SMTP_URL: smtp.url },
    logins,
  };
};
