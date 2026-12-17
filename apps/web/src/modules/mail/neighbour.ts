import type { QueryClient } from "@tanstack/react-query";
import { Array as Arr } from "effect";

import type { Category } from "@courriel/contracts/mail/category";

import type { Target } from "#/modules/mail/mail-act.ts";
import { conversationsQuery } from "#/modules/mail/mail-queries.ts";

/** The conversation after the open one that is not of `targets`, else the one before; `null` without any. */
export const neighbourOf = (
  queryClient: QueryClient,
  {
    account,
    folder,
    grouped,
    openId,
    query,
    targets,
  }: {
    readonly account: string;
    readonly folder: string;
    readonly grouped: readonly Category[];
    readonly openId: string;
    readonly query: string;
    readonly targets: readonly Pick<Target, "id">[];
  }
) => {
  const gone = new Set(targets.map(({ id }) => id));

  const ids = (
    queryClient.getQueryData(
      conversationsQuery(account, folder, query, grouped).queryKey
    )?.pages ?? []
  ).flatMap(({ conversations }) => conversations.map(({ id }) => id));

  const at = ids.indexOf(openId);

  return (
    ids.slice(at + 1).find((id) => !gone.has(id)) ??
    Arr.reverse(ids.slice(0, Math.max(at, 0))).find((id) => !gone.has(id)) ??
    null
  );
};
