import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import type { Act, Change, Target } from "#/modules/mail/mail-act.ts";
import { leaves } from "#/modules/mail/mail-cache.ts";
import { neighbourOf } from "#/modules/mail/neighbour.ts";

const WIDE = "(min-width: 48rem)";

const isUnreading = (act: Act) => act._tag === "MarkRead" && !act.read;

/**
 * A conversation that leaves the folder while it is open gives its place to the next, so a whole inbox is sorted
 * without going back to the list; a phone, which shows one or the other, goes back. One marked unread is closed, or
 * it would be read again.
 */
export const useLeaveOpen = (
  folder: string,
  query: string,
  openId: string | null
) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return async (act: Act, { action }: Change, targets: readonly Target[]) => {
    const isLeft = leaves(folder, action) || isUnreading(act);

    if (
      openId === null ||
      !isLeft ||
      !targets.some(({ id }) => id === openId)
    ) {
      return;
    }

    const next =
      !isUnreading(act) && window.matchMedia(WIDE).matches
        ? neighbourOf(queryClient, { folder, openId, query, targets })
        : null;

    await (next === null
      ? navigate({ params: { folder }, search: true, to: "/mail/$folder" })
      : navigate({
          params: { conversation: next, folder },
          replace: true,
          search: true,
          to: "/mail/$folder/$conversation",
        }));
  };
};
