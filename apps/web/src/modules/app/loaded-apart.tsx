import { useSyncExternalStore } from "react";
import type { ComponentType } from "react";

import { m } from "@courriel/i18n/messages";
import { Skeleton } from "@courriel/ui/skeleton";

import type { QueryMessages } from "#/modules/app/query-states.tsx";
import { RetryAlert } from "#/modules/app/retry-alert.tsx";
import { useOffline } from "#/modules/offline/connection.ts";

interface Loading<Props> {
  readonly Component: ComponentType<Props> | null;
  readonly hasFailed: boolean;
  readonly hasRetried: boolean;
  readonly isLoading: boolean;
}

const loadPageAgain = async () => {
  window.location.reload();
  await Promise.resolve();
};

/**
 * A component whose code loads apart from the page, shown as `Part`. Where `lazy` throws a failed load at the whole
 * app, and keeps it, this one shows a retry in its place, and loads again once the network is back.
 */
export const loadedApart = <Props extends object>(
  importComponent: () => Promise<ComponentType<Props>>,
  {
    retryClassName,
    messages,
  }: {
    readonly retryClassName?: string;
    readonly messages: QueryMessages;
  }
) => {
  const listeners = new Set<() => void>();

  let loading: Loading<Props> = {
    Component: null,
    hasFailed: false,
    hasRetried: false,
    isLoading: false,
  };

  const change = (next: Loading<Props>) => {
    loading = next;

    for (const listener of listeners) {
      listener();
    }
  };

  const load = async () => {
    if (loading.isLoading || loading.Component !== null) {
      return;
    }

    change({ ...loading, isLoading: true });

    try {
      const Component = await importComponent();
      change({ ...loading, Component, isLoading: false });
    } catch {
      change({ ...loading, hasFailed: true, isLoading: false });
    }
  };

  const retry = async () => {
    await load();
    change({ ...loading, hasRetried: true });
  };

  const loadInPage = () => {
    void load();
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    window.addEventListener("online", loadInPage);
    loadInPage();

    return () => {
      listeners.delete(listener);

      if (listeners.size === 0) {
        window.removeEventListener("online", loadInPage);
      }
    };
  };

  const read = () => loading;

  const Part = (props: Props) => {
    const offline = useOffline();

    const { Component, hasFailed, hasRetried, isLoading } =
      useSyncExternalStore(subscribe, read, read);

    if (Component !== null) {
      return <Component {...props} />;
    }

    if (!hasFailed) {
      return <Skeleton aria-label={messages.loading()} className="h-48" />;
    }

    // WARNING: some browsers (Chrome 152) keep a failed import until the page loads again: there, trying again never works.
    const recovery =
      hasRetried && !offline
        ? { action: m.common_load_page_again(), onRetry: loadPageAgain }
        : { onRetry: retry };

    return (
      <div className={retryClassName}>
        <RetryAlert
          {...recovery}
          inRow
          isRetrying={isLoading}
          message={messages.loadFailed()}
        />
      </div>
    );
  };

  return { Part, load };
};
