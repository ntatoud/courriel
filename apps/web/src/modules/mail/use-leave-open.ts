import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { useAccount } from "#/modules/accounts/account-context.ts";
import type { Act, Change, Target } from "#/modules/mail/mail-act.ts";
import { leaves } from "#/modules/mail/mail-change.ts";
import { neighbourOf } from "#/modules/mail/neighbour.ts";
import { useGrouped } from "#/modules/preferences/use-grouped.ts";

const WIDE = "(min-width: 48rem)";

const isUnreading = (act: Act) => act._tag === "MarkRead" && !act.read;

/**
 * A conversation that leaves the folder while it is open gives its place to the next, so a whole inbox is sorted
 * without going back to the list; a phone, which shows one or the other, goes back, and so does one that `isClosed`.
 */
export const useOpenNext = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const grouped = useGrouped();

  return async ({
    isClosed = false,
    ...left
  }: Omit<Parameters<typeof neighbourOf>[1], "grouped"> & {
    readonly isClosed?: boolean;
  }) => {
    const { account, folder } = left;

    const next =
      !isClosed && window.matchMedia(WIDE).matches
        ? neighbourOf(queryClient, { ...left, grouped })
        : null;

    await (next === null
      ? navigate({
          params: { account, folder },
          search: true,
          to: "/mail/u/$account/$folder",
        })
      : navigate({
          params: { account, conversation: next, folder },
          replace: true,
          resetScroll: false,
          search: true,
          to: "/mail/u/$account/$folder/$conversation",
        }));
  };
};

/** Leaves the open conversation when an act takes it out of the folder. One marked unread is closed, or it would be read again. */
export const useLeaveOpen = (
  folder: string,
  query: string,
  openId: string | null
) => {
  const account = useAccount();
  const openNext = useOpenNext();

  return async (act: Act, { action }: Change, targets: readonly Target[]) => {
    const isLeft = leaves(folder, action) || isUnreading(act);

    if (
      openId === null ||
      !isLeft ||
      !targets.some(({ id }) => id === openId)
    ) {
      return;
    }

    await openNext({
      account,
      folder,
      isClosed: isUnreading(act),
      openId,
      query,
      targets,
    });
  };
};
