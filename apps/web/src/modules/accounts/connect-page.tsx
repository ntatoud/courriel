import { RiArrowLeftLine } from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";
import { buttonVariants } from "@courriel/ui/button";

import { accountsQuery } from "#/modules/accounts/accounts-query.ts";
import { AppLayout } from "#/modules/app/app-layout.tsx";
import { ConnectAccount } from "#/modules/mail/connect-account.tsx";

export const ConnectPage = ({
  account,
}: {
  readonly account: string | null;
}) => {
  const { data: accounts = [] } = useQuery(accountsQuery());

  return (
    <AppLayout>
      <div className="mx-auto flex w-full max-w-md flex-col items-start gap-2 *:last:w-full">
        {accounts.length === 0 ? null : (
          <Link
            className={buttonVariants({
              className: "-ml-2.5",
              size: "sm",
              variant: "ghost",
            })}
            to="/"
          >
            <RiArrowLeftLine aria-hidden data-icon="inline-start" />
            {m.settings_back()}
          </Link>
        )}
        <ConnectAccount account={account} key={account} />
      </div>
    </AppLayout>
  );
};
