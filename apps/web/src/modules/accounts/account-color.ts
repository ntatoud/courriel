import type { Account } from "#/modules/accounts/account.ts";
import { LABEL_COLORS } from "#/modules/mail/label-colors.ts";
import type { LabelColor } from "#/modules/mail/label-colors.ts";

const HASH_FACTOR = 31;
const HASH_LIMIT = 65_521;

const hashOf = (email: string) => {
  let hash = 0;

  for (const character of email) {
    hash = (hash * HASH_FACTOR + (character.codePointAt(0) ?? 0)) % HASH_LIMIT;
  }

  return hash;
};

/** The color of an account: one its address gives, or the next that no account connected before it has, while some are left. */
export const accountColor = (account: string, accounts: readonly Account[]) => {
  const taken = new Set<LabelColor>();

  const colorFor = (email: string) => {
    const start = hashOf(email) % LABEL_COLORS.length;

    const turned = [
      ...LABEL_COLORS.slice(start),
      ...LABEL_COLORS.slice(0, start),
    ];

    return turned.find((color) => !taken.has(color)) ?? LABEL_COLORS[0];
  };

  for (const { email } of accounts) {
    if (email === account) {
      break;
    }

    taken.add(colorFor(email));
  }

  return colorFor(account);
};
