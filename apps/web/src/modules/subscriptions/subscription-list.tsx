import { RiNewspaperLine } from "@remixicon/react";

import type { SubscriptionList as Listed } from "@courriel/contracts/mail/subscription-list";
import { formatDate } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import { useConfirm } from "@courriel/ui/alert-dialog";
import { Button } from "@courriel/ui/button";

import { EmptyState } from "#/modules/app/empty-state.tsx";
import { EndDialog } from "#/modules/subscriptions/end-dialog.tsx";
import type { Ending } from "#/modules/subscriptions/end-dialog.tsx";
import {
  namedSubscriptions,
  subscriptionKey,
} from "#/modules/subscriptions/named-subscription.ts";
import { useSubscriptionEnds } from "#/modules/subscriptions/subscription-ends.ts";
import { SubscriptionRow } from "#/modules/subscriptions/subscription-row.tsx";
import { useEndSubscription } from "#/modules/subscriptions/use-end-subscription.ts";

const Notices = ({
  inboxOnly,
  isLooking,
  onLookFurther,
  since,
}: Pick<Listed, "inboxOnly" | "since"> & {
  readonly isLooking: boolean;
  readonly onLookFurther: () => Promise<void>;
}) => (
  <>
    {since === null ? null : (
      <div className="bg-muted px-safe-4 flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm">
        <p>{m.subscriptions_since({ date: formatDate(since) })}</p>
        <Button
          disabled={isLooking}
          focusableWhenDisabled
          onClick={onLookFurther}
          size="sm"
          variant="outline"
        >
          {m.subscriptions_further()}
        </Button>
      </div>
    )}
    {inboxOnly ? (
      <p className="bg-muted px-safe-4 py-3 text-sm">
        {m.subscriptions_inbox_only()}
      </p>
    ) : null}
  </>
);

export const SubscriptionList = ({
  listed: { inboxOnly, since, subscriptions },
  now,
  ...looking
}: {
  readonly isLooking: boolean;
  readonly listed: Listed;
  readonly now: Date;
  readonly onLookFurther: () => Promise<void>;
}) => {
  const confirm = useConfirm<Ending>();
  const endOf = useSubscriptionEnds();
  const end = useEndSubscription();

  return (
    <>
      <Notices {...looking} inboxOnly={inboxOnly} since={since} />
      {subscriptions.length === 0 ? (
        <EmptyState
          description={m.subscriptions_empty_description()}
          icon={<RiNewspaperLine aria-hidden />}
          title={m.subscriptions_empty_title()}
        />
      ) : (
        <ul>
          {namedSubscriptions(subscriptions, inboxOnly || since !== null).map(
            (named) => (
              <SubscriptionRow
                end={endOf(named.subscription)}
                key={subscriptionKey(named.subscription)}
                named={named}
                now={now}
                onAsk={(isTrashOnly) => {
                  void confirm({ isTrashOnly, named });
                }}
                onRetry={(action) => {
                  void end(named, action);
                }}
              />
            )
          )}
        </ul>
      )}
      <EndDialog
        confirm={confirm}
        onEnd={(...asked) => {
          void end(...asked);
        }}
      />
    </>
  );
};
