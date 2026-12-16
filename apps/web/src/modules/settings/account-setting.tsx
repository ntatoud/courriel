import { useQueryClient } from "@tanstack/react-query";
import { Effect } from "effect";

import { useMutation } from "@courriel/effect-query/use-mutation";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Skeleton } from "@courriel/ui/skeleton";
import { toast } from "@courriel/ui/toast";

import { api } from "#/lib/api.ts";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { forgetKept } from "#/modules/compose/kept-draft.ts";
import { keepSignature } from "#/modules/compose/signature.ts";
import { badgeApp } from "#/modules/notifications/app-badge.ts";
import { useOffline } from "#/modules/offline/connection.ts";

const forgetAll = () => {
  forgetKept();
  keepSignature("");
  void badgeApp(0);
};

export const AccountSetting = () => {
  const queryClient = useQueryClient();
  const disconnect = useMutation(api.mail.disconnect.mutationOptions());
  const offline = useOffline();

  const forget = async () => {
    await Effect.runPromise(
      disconnect.mutate().pipe(
        Effect.tap(() => Effect.sync(forgetAll)),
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
    <QueryStates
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
          <div className="flex flex-wrap items-center gap-4">
            <p className="min-w-0 text-sm break-words">{email}</p>
            <Button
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
  );
};
