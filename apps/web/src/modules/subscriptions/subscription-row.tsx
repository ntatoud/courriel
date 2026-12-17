import { useRef } from "react";

import { formatMoment } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { useOffline } from "#/modules/offline/connection.ts";
import { subscriptionKey } from "#/modules/subscriptions/named-subscription.ts";
import type { NamedSubscription } from "#/modules/subscriptions/named-subscription.ts";
import { failureWords } from "#/modules/subscriptions/subscription-ends.ts";
import type {
  EndAction,
  FailedEnd,
  useSubscriptionEnds,
} from "#/modules/subscriptions/subscription-ends.ts";

interface Asking {
  /** Asks the User first; `isTrashOnly` leaves the subscription as it is. */
  readonly onAsk: (isTrashOnly: boolean) => void;
  /** Asks the server again what the User already confirmed. */
  readonly onRetry: (action: EndAction) => void;
}

const FailedNotice = ({
  failed,
  isDisabled,
  isUnsubscribed,
  name,
  onAsk,
  onRetry,
}: Asking & {
  readonly failed: FailedEnd;
  readonly isDisabled: boolean;
  readonly isUnsubscribed: boolean;
  readonly name: string;
}) => (
  <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-2">
    <p className="text-destructive text-sm">{failureWords(name, failed)}</p>
    <div className="flex flex-wrap gap-2">
      <Button
        disabled={isDisabled}
        onClick={() => {
          onRetry(isUnsubscribed ? "Trash" : failed.action);
        }}
        size="sm"
        variant="outline"
      >
        {m.common_try_again()}
      </Button>
      {isUnsubscribed || failed.action === "Trash" ? null : (
        <Button
          disabled={isDisabled}
          onClick={() => {
            onAsk(true);
          }}
          size="sm"
          variant="outline"
        >
          {m.subscriptions_only_trash()}
        </Button>
      )}
    </div>
  </div>
);

export const SubscriptionRow = ({
  end: { failed, isBusy, isUnsubscribed },
  named: { calledBy, count, subscription },
  now,
  onAsk,
  onRetry,
}: Asking & {
  readonly end: ReturnType<ReturnType<typeof useSubscriptionEnds>>;
  readonly named: NamedSubscription;
  readonly now: Date;
}) => {
  const isDisabled = useOffline() || isBusy;
  const { address, date, way } = subscription;
  const isTrashOnly = isUnsubscribed || way === null;
  const mainButton = useRef<HTMLButtonElement>(null);

  // WARNING: the notice goes with the failure it tells: a button pressed in it would take the focus away with it.
  const keepFocus = () => {
    mainButton.current?.focus();
  };

  return (
    <li
      data-subscription={subscriptionKey(subscription)}
      className="contain-row px-safe-4 row-separator row-separator-from-4 relative flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-medium">{calledBy}</span>
        {calledBy === address ? null : (
          <span className="text-muted-foreground truncate">{address}</span>
        )}
        <span className="text-muted-foreground flex flex-wrap gap-x-3 text-xs tabular-nums">
          <span>
            {count === "1"
              ? m.subscriptions_message()
              : m.subscriptions_messages({ count })}
          </span>
          {date === null ? null : (
            <span>
              {m.subscriptions_newest()}{" "}
              <time dateTime={date.toISOString()}>
                {formatMoment(date, now)}
              </time>
            </span>
          )}
        </span>
      </div>
      <Button
        aria-label={
          isTrashOnly
            ? m.subscriptions_trash_from({ name: calledBy })
            : m.subscriptions_unsubscribe_from({ name: calledBy })
        }
        disabled={isDisabled}
        focusableWhenDisabled
        ref={mainButton}
        onClick={() => {
          onAsk(isTrashOnly);
        }}
        size="sm"
        variant="outline"
      >
        {isTrashOnly ? m.subscriptions_trash() : m.mail_unsubscribe()}
      </Button>
      {failed === null ? null : (
        <FailedNotice
          failed={failed}
          isDisabled={isDisabled}
          isUnsubscribed={isUnsubscribed}
          name={calledBy}
          onAsk={(isOnlyTrash) => {
            keepFocus();
            onAsk(isOnlyTrash);
          }}
          onRetry={(action) => {
            keepFocus();
            onRetry(action);
          }}
        />
      )}
    </li>
  );
};
