import { useHotkeys } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";

import type { Account } from "#/modules/accounts/account.ts";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

/** A key for each of the first nine accounts, in the order of the menu; a single account has nowhere to go. */
export const AccountShortcuts = ({
  accounts,
}: {
  readonly accounts: readonly Account[];
}) => {
  const navigate = useNavigate();

  useHotkeys(
    DIGITS.flatMap((digit, index) => {
      const email = accounts[index]?.email;

      return email === undefined || accounts.length === 1
        ? []
        : [
            {
              callback: () => {
                void navigate({
                  params: { account: email, folder: "inbox" },
                  to: "/mail/u/$account/$folder",
                });
              },
              hotkey: `Mod+Shift+${digit}` as const,
              options: {
                meta: {
                  group: m.accounts_shortcuts(),
                  name: m.mail_go_to({ name: email }),
                },
              },
            },
          ];
    }),
    { requireReset: true }
  );

  return null;
};
