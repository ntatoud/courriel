import { useQuery } from "@tanstack/react-query";
import type {
  QueryKey,
  QueryObserverResult,
  UseQueryOptions,
} from "@tanstack/react-query";
import type { Array as Arr, Option } from "effect";
import type { ReactElement, ReactNode } from "react";

import { matchListQuery, matchQuery } from "@courriel/ui-state";

import { RefreshFailedAlert } from "#/modules/app/refresh-failed-alert.tsx";
import { RetryAlert } from "#/modules/app/retry-alert.tsx";
import { RetryIcon } from "#/modules/app/retry-icon.tsx";
import { useOffline } from "#/modules/offline/connection.ts";

export interface QueryMessages {
  readonly loadFailed: () => string;
  readonly loading: () => string;
  /** Without it, a failed refresh shows nothing: the content stays as it was. */
  readonly refreshFailed?: () => string;
}

interface LoadingProps {
  readonly inRow?: boolean;
  readonly isCompact?: boolean;
  readonly isRetrying: boolean;
  readonly offline: boolean;
  readonly messages: QueryMessages;
  readonly onRetry: () => Promise<void>;
  readonly skeleton: ReactNode;
}

interface Shown {
  readonly className?: string;
  readonly messages: QueryMessages;
  /** Stands in for the content while it loads; give its root `aria-hidden="true"`. */
  readonly skeleton: ReactNode;
}

interface QueryProps<
  Fetched,
  Failure,
  Loaded,
  Key extends QueryKey,
> extends Shown {
  readonly options: UseQueryOptions<Fetched, Failure, Loaded, Key>;
}

interface ListProps<Item> {
  readonly children: (items: Arr.NonEmptyReadonlyArray<Item>) => ReactElement;
  readonly empty: ReactElement;
}

const loadingCases = ({
  inRow = false,
  isCompact = false,
  isRetrying,
  messages,
  offline,
  onRetry,
  skeleton,
}: LoadingProps) => {
  const failed = () => {
    const failure = {
      isRetrying,
      message: messages.loadFailed(),
      onRetry: async () => {
        await onRetry();
      },
    };

    return isCompact ? (
      <RetryIcon {...failure} />
    ) : (
      <RetryAlert {...failure} inRow={inRow} />
    );
  };

  return {
    Error: failed,
    Pending: () =>
      offline ? (
        failed()
      ) : (
        <div className="flex flex-col gap-4">
          <output className="sr-only">{messages.loading()}</output>
          {skeleton}
        </div>
      ),
  };
};

const Refreshed = ({
  children,
  className = "flex flex-1 flex-col gap-4",
  error,
  message,
}: {
  readonly children: ReactElement;
  readonly className: string | undefined;
  readonly error: Option.Option<unknown>;
  readonly message: string | undefined;
}) =>
  message === undefined ? (
    children
  ) : (
    <div className={className}>
      <RefreshFailedAlert error={error} message={message} />
      {children}
    </div>
  );

/** A query's states: its data once loaded, a skeleton until then, a retry when it fails. */
export const QueryStates = <Fetched, Failure, Loaded, Key extends QueryKey>({
  children,
  className,
  inRow = false,
  isCompact = false,
  messages,
  options,
  skeleton,
}: QueryProps<Fetched, Failure, Loaded, Key> & {
  /** Where only an icon fits: a failed load is a button, its message in a tooltip. */
  readonly isCompact?: boolean;
  readonly children: (data: Loaded) => ReactElement;
  /** In a row of a card: its offline state takes one line, not a page. */
  readonly inRow?: boolean;
}) => {
  const query = useQuery(options);
  const offline = useOffline();

  return matchQuery(query, {
    ...loadingCases({
      inRow,
      isCompact,
      isRetrying: query.isFetching,
      messages,
      offline,
      onRetry: async () => {
        await query.refetch();
      },
      skeleton,
    }),
    Success: ({ data, refreshError }) => (
      <Refreshed
        className={className}
        error={refreshError}
        message={messages.refreshFailed?.()}
      >
        {children(data)}
      </Refreshed>
    ),
  });
};

/** `QueryStates` for a list: `empty` without an item, `children` given at least one. */
export const ListQueryStates = <Fetched, Failure, Item, Key extends QueryKey>({
  options,
  ...props
}: ListProps<Item> &
  Omit<QueryProps<Fetched, Failure, readonly Item[], Key>, keyof Shown> &
  Shown) => <ListResultStates {...props} query={useQuery(options)} />;

export const ListResultStates = <Failure, Item>({
  children,
  className,
  empty,
  messages,
  query,
  skeleton,
}: ListProps<Item> &
  Shown & {
    readonly query: QueryObserverResult<readonly Item[], Failure>;
  }) => {
  const offline = useOffline();

  const refreshed = (
    content: ReactElement,
    refreshError: Option.Option<Failure>
  ) => (
    <Refreshed
      className={className}
      error={refreshError}
      message={messages.refreshFailed?.()}
    >
      {content}
    </Refreshed>
  );

  return matchListQuery(query, {
    ...loadingCases({
      isRetrying: query.isFetching,
      messages,
      offline,
      onRetry: async () => {
        await query.refetch();
      },
      skeleton,
    }),
    Empty: ({ refreshError }) => refreshed(empty, refreshError),
    Success: ({ data, refreshError }) =>
      refreshed(children(data), refreshError),
  });
};
