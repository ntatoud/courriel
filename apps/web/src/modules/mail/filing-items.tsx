import { RiAlertLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { MenuItem } from "@courriel/ui/menu";

import { LabelItems } from "#/modules/mail/label-items.tsx";
import type { Target } from "#/modules/mail/mail-act.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";
import { MenuKey } from "#/modules/shortcuts/menu-key.tsx";

/** Where conversations can be filed, in a menu: a label, or Spam. */
export const FilingItems = ({
  targets,
}: {
  readonly targets: readonly Target[];
}) => {
  const { act, folder, isOffline } = useTriage();

  return (
    <>
      <LabelItems targets={targets} />
      {folder === "spam" ? null : (
        <MenuItem
          disabled={isOffline}
          onSelect={async () => {
            await act({ _tag: "Spam" }, targets);
          }}
        >
          <RiAlertLine aria-hidden />
          {m.mail_spam()}
          <MenuKey id="mail.spam" />
        </MenuItem>
      )}
    </>
  );
};
