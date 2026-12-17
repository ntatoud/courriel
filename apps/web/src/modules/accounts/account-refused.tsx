import { RiLockLine } from "@remixicon/react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";
import { Button, buttonVariants } from "@courriel/ui/button";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { EmptyState } from "#/modules/app/empty-state.tsx";
import { restartMail } from "#/modules/mail/mail-queries.ts";

export const AccountRefused = () => {
  const account = useAccount();
  const queryClient = useQueryClient();

  return (
    <EmptyState
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            className={buttonVariants({ variant: "default" })}
            search={{ account }}
            to="/connect"
          >
            {m.accounts_reconnect()}
          </Link>
          <Button
            onClick={async () => {
              await restartMail(queryClient, account);
            }}
            variant="outline"
          >
            {m.common_try_again()}
          </Button>
        </div>
      }
      description={m.accounts_refused_description({ email: account })}
      icon={<RiLockLine aria-hidden />}
      title={m.accounts_refused_title()}
    />
  );
};
