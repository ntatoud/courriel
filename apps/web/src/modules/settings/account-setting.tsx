import { useQueryClient } from "@tanstack/react-query";
import { Effect } from "effect";
import { useId } from "react";

import { useMutation } from "@courriel/effect-query/use-mutation";
import { m } from "@courriel/i18n/messages";
import { useConfirm } from "@courriel/ui/alert-dialog";
import { Button } from "@courriel/ui/button";
import { Skeleton } from "@courriel/ui/skeleton";
import { toast } from "@courriel/ui/toast";

import { api } from "#/lib/api.ts";
import { ConfirmDialog } from "#/modules/app/confirm-dialog.tsx";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { forgetKept } from "#/modules/compose/kept-draft.ts";
import { keepSignature } from "#/modules/compose/signature.ts";
import { badgeApp } from "#/modules/notifications/app-badge.ts";
import { useOffline } from "#/modules/offline/connection.ts";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

const forgetAll = () => {
  forgetKept();
  keepSignature("");
  void badgeApp(0);
};

export const AccountSetting = ({
  onForget,
}: {
  /** Runs once the account is disconnected and what this device kept of it is gone. */
  readonly onForget: () => void;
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
      disconnect.mutate().pipe(
        Effect.tap(() =>
          Effect.sync(() => {
            forgetAll();
            onForget();
          })
        ),
        Effect.andThen(
          Effect.promise(async () => {
            await queryClient.resetQueries({ queryKey: api.mail.key() });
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

  return (
    <SettingsRow
      description={
        offline
          ? m.settings_account_offline()
          : m.settings_account_description()
      }
      descriptionId={descriptionId}
      label={m.settings_account()}
    >
      <QueryStates
        inRow
        messages={{
          loadFailed: m.mail_account_failed,
          loading: m.mail_account_loading,
        }}
        options={api.mail.account.queryOptions()}
        skeleton={<Skeleton aria-hidden="true" className="h-9 w-60" />}
      >
        {({ email }) =>
          email === null ? (
            <p className="text-muted-foreground text-sm">
              {m.settings_no_account()}
            </p>
          ) : (
            <div className="flex max-w-full flex-wrap items-center gap-x-4 gap-y-2 @xl:justify-end">
              <p className="min-w-0 text-sm wrap-anywhere">{email}</p>
              <Button
                aria-describedby={descriptionId}
                disabled={offline || disconnect.isPending}
                focusableWhenDisabled
                onClick={forget}
                variant="outline"
              >
                {m.settings_disconnect()}
              </Button>
            </div>
          )
        }
      </QueryStates>
      <ConfirmDialog
        action={m.settings_disconnect()}
        confirm={confirm}
        description={m.settings_disconnect_description()}
        title={m.settings_disconnect_title()}
      />
    </SettingsRow>
  );
};
