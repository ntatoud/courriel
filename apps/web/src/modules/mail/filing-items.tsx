import { RiAlertLine, RiFilter3Line } from "@remixicon/react";
import { Array as Arr, Option, pipe } from "effect";

import { m } from "@courriel/i18n/messages";
import { MenuItem } from "@courriel/ui/menu";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { isSame } from "#/modules/mail/correspondents.ts";
import { LabelItems } from "#/modules/mail/label-items.tsx";
import { isApart } from "#/modules/mail/mail-act.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";
import type { Triaged } from "#/modules/mail/use-triage-acts.tsx";
import { MenuKey } from "#/modules/shortcuts/menu-key.tsx";

const NOBODY = { address: "" };

const FilterItem = ({ senders }: Pick<Triaged, "senders">) => {
  const { filterFrom, folder } = useTriage();
  const account = useAccount();

  const { address } = pipe(
    senders,
    Arr.findLast(
      (sender) => sender.address !== "" && !isSame(sender.address, account)
    ),
    Option.getOrElse(() => NOBODY)
  );

  return address === "" || isApart(folder) ? null : (
    <MenuItem
      onSelect={() => {
        filterFrom(address);
      }}
    >
      <RiFilter3Line aria-hidden />
      {m.filters_from_message()}
    </MenuItem>
  );
};

/** Where conversations can be filed, in a menu: a label, now or for all the mail to come from their sender, or Spam. */
export const FilingItems = ({
  targets,
}: {
  readonly targets: readonly Triaged[];
}) => {
  const { act, folder, isOffline } = useTriage();

  return (
    <>
      <LabelItems targets={targets} />
      {targets.length === 1 ? (
        <FilterItem senders={targets[0].senders} />
      ) : null}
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
