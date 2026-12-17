import { RiRefreshLine } from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { useSidebar } from "@courriel/ui/sidebar";
import { Skeleton } from "@courriel/ui/skeleton";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { FoldersButton } from "#/modules/mail/folders-button.tsx";
import { subscriptionsQuery } from "#/modules/mail/mail-queries.ts";
import { OfflineBanner } from "#/modules/offline/offline-banner.tsx";
import { SubscriptionList } from "#/modules/subscriptions/subscription-list.tsx";

const ROWS = ["one", "two", "three", "four", "five", "six"] as const;

const SubscriptionsSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col">
    <p className="text-muted-foreground px-safe-4 py-3 text-sm">
      {m.subscriptions_loading()}
    </p>
    {ROWS.map((row) => (
      <div
        className="px-safe-4 flex items-center gap-4 border-b py-3"
        key={row}
      >
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-3.5 w-3/5" />
        </div>
        <Skeleton className="h-8 w-24" />
      </div>
    ))}
  </div>
);

export const SubscriptionsPanel = () => {
  const options = subscriptionsQuery(useAccount());
  const { dataUpdatedAt, isFetching, refetch } = useQuery(options);
  const isCollapsed = useSidebar().state === "collapsed";

  const look = async () => {
    await refetch();
  };

  return (
    <main className="relative flex min-w-0 flex-1 flex-col">
      <header
        className={`window-drag pl-window-buttons-2 scroll-edge scroll-edge-fade-7 scroll-edge-overhang-4 absolute inset-x-0 top-0 z-10 flex h-14 items-center gap-1 pr-2 lg:pl-4 ${isCollapsed ? "lg:ml-window-buttons-collapsed" : ""}`}
      >
        <FoldersButton />
        <h1 className="font-heading min-w-0 flex-1 truncate text-lg font-semibold">
          {m.subscriptions_title()}
        </h1>
        <OfflineBanner />
        <Button
          aria-label={m.mail_refresh()}
          disabled={isFetching}
          focusableWhenDisabled
          onClick={look}
          size="icon"
          variant="ghost"
        >
          <RiRefreshLine
            aria-hidden
            className={isFetching ? "motion-safe:animate-spin" : ""}
          />
        </Button>
      </header>
      <section
        aria-label={m.subscriptions_title()}
        tabIndex={-1}
        className="pb-safe min-h-0 flex-1 scroll-pt-14 overflow-y-auto overscroll-contain pt-14 outline-none *:[p]:p-4"
      >
        <QueryStates
          className="flex flex-col *:[p]:px-4 *:[p]:py-2"
          messages={{
            loadFailed: m.subscriptions_failed,
            loading: m.subscriptions_loading,
            refreshFailed: m.subscriptions_refresh_failed,
          }}
          options={options}
          skeleton={<SubscriptionsSkeleton />}
        >
          {(listed) => (
            <SubscriptionList
              isLooking={isFetching}
              listed={listed}
              now={new Date(dataUpdatedAt)}
              onLookFurther={look}
            />
          )}
        </QueryStates>
      </section>
    </main>
  );
};
