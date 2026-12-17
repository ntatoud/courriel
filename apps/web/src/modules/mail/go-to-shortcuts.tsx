import { useHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { useCompose } from "#/modules/compose/compose-context.ts";
import { blankDraft } from "#/modules/compose/draft.ts";
import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

const GO_TO = ["inbox", "starred", "sent", "drafts", "all"] as const;

/** The keys that work on every page of the mail: to a folder, and to a new message. */
export const GoToShortcuts = () => {
  const account = useAccount();
  const navigate = useNavigate();
  const { write } = useCompose();

  useHotkeys(
    GO_TO.map((to) => ({
      callback: () => {
        void navigate({
          params: { account, folder: to },
          to: "/mail/u/$account/$folder",
        });
      },
      hotkey: appHotkeys[`mail.go-to-${to}`],
    }))
  );

  useHotkey(appHotkeys["compose.new"], () => {
    write(blankDraft(account));
  });

  return null;
};
