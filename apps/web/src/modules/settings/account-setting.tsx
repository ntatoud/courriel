import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Effect } from "effect";
import { useId } from "react";

import { useMutation } from "@courriel/effect-query/use-mutation";
import { m } from "@courriel/i18n/messages";
import { useConfirm } from "@courriel/ui/alert-dialog";
import { Button, buttonVariants } from "@courriel/ui/button";
import { toast } from "@courriel/ui/toast";

import { api } from "#/lib/api.ts";
import { forgetPicture } from "#/modules/accounts/account-picture.ts";
import { forgetLastAccount } from "#/modules/accounts/last-account.ts";
import { ConfirmDialog } from "#/modules/app/confirm-dialog.tsx";
import { forgetKept } from "#/modules/compose/kept-draft.ts";
import { forgetSignature } from "#/modules/compose/signature.ts";
import { forgetFilters } from "#/modules/filters/kept-filters.ts";
import { forgetLabelColors } from "#/modules/mail/label-colors.ts";
import { accountKeys } from "#/modules/mail/mail-queries.ts";
import { badgeApp } from "#/modules/notifications/app-badge.ts";
import { useOffline } from "#/modules/offline/connection.ts";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

const forgetOnDevice = (account: string) => {
  forgetKept(account);
  forgetSignature(account);
  forgetLastAccount(account);
  forgetLabelColors(account);
  forgetFilters(account);
  forgetPicture(account);
};

export const AccountSetting = ({
  email,
  isRefused,
  unreadElsewhere,
}: {
  readonly email: string;
  readonly isRefused: boolean;
  /** What waits in the other accounts, which the app's icon still counts once this one is gone. */
  readonly unreadElsewhere: number;
}) => {
  const descriptionId = useId();
  const confirm = useConfirm<null>();
  const queryClient = useQueryClient();
  const disconnect = useMutation(api.mail.disconnect.mutationOptions());
  const offline = useOffline();

  const forget = async () => {
    if (!(await confirm(null))) {
      return;
    }

    await Effect.runPromise(
      disconnect.mutate({ query: { account: email } }).pipe(
        Effect.andThen(
          Effect.promise(async () => {
            forgetOnDevice(email);
            void badgeApp(unreadElsewhere);
            await queryClient.invalidateQueries({
              queryKey: api.mail.accounts.key(),
            });

            for (const queryKey of accountKeys(email)) {
              queryClient.removeQueries({ queryKey });
            }
          })
        ),
        Effect.catch(() =>
          Effect.sync(() => {
            toast.error(m.settings_disconnect_failed());
          })
        )
      )
    );
  };

  const connected = isRefused
    ? m.accounts_refused_title()
    : m.settings_account_description();

  return (
    <SettingsRow
      description={offline ? m.settings_account_offline() : connected}
      descriptionId={descriptionId}
      label={email}
    >
      <div className="flex flex-wrap gap-2">
        {isRefused ? (
          <Link
            aria-label={m.accounts_reconnect_of({ email })}
            className={buttonVariants()}
            search={{ account: email }}
            to="/connect"
          >
            {m.accounts_reconnect()}
          </Link>
        ) : null}
        <Button
          aria-describedby={descriptionId}
          aria-label={m.settings_disconnect_of({ email })}
          disabled={offline || disconnect.isPending}
          focusableWhenDisabled
          onClick={forget}
          variant="outline"
        >
          {m.settings_disconnect()}
        </Button>
      </div>
      <ConfirmDialog
        action={m.settings_disconnect()}
        confirm={confirm}
        description={m.settings_disconnect_description()}
        title={m.settings_disconnect_title({ email })}
      />
    </SettingsRow>
  );
};
