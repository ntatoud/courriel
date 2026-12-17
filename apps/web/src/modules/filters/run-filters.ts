import type { QueryClient } from "@tanstack/react-query";
import { Effect, Predicate } from "effect";

import { api } from "#/lib/api.ts";
import {
  filterProgress,
  filtersOf,
  keepFilterProgress,
} from "#/modules/filters/kept-filters.ts";

const LONGEST_WAIT = "5 seconds";

const runs = new WeakMap<QueryClient, Map<string, Promise<void>>>();

const runsOf = (queryClient: QueryClient) => {
  const known = runs.get(queryClient) ?? new Map<string, Promise<void>>();
  runs.set(queryClient, known);

  return known;
};

const run = async (account: string, onFiled: () => void) => {
  const { filed, progress } = await api.mail.runFilters.fetch({
    payload: {
      filters: filtersOf(account).map(({ filter }) => filter),
      progress: filterProgress(account),
    },
    query: { account },
  });

  if (filtersOf(account).length > 0) {
    keepFilterProgress(account, progress);
  }

  if (filed > 0) {
    onFiled();
  }
};

const currentRun = async (
  running: Map<string, Promise<void>>,
  account: string,
  onFiled: () => void
) => {
  const current =
    running.get(account) ??
    run(account, onFiled).finally(() => {
      running.delete(account);
    });

  running.set(account, current);
  await current;
};

/**
 * Has the filters of `account` file the mail that came since they last ran, so that what reads the inbox next finds it
 * filed. One run at a time: who asks meanwhile waits for it too, but never long. The next run takes up one that failed.
 */
export const runFilters = async (
  queryClient: QueryClient,
  account: string,
  onFiled: () => void
) => {
  if (filtersOf(account).length === 0) {
    return;
  }

  try {
    await Promise.race([
      currentRun(runsOf(queryClient), account, onFiled),
      Effect.runPromise(Effect.sleep(LONGEST_WAIT)),
    ]);
  } catch (error) {
    // WARNING: each read with a refused password is a failed login, which Google may lock the account for.
    if (Predicate.isTagged(error, "MailCredentialsRefused")) {
      throw error;
    }
  }
};
