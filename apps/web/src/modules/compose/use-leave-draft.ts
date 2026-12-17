import { useQueryClient } from "@tanstack/react-query";
import { useMatchRoute, useRouter } from "@tanstack/react-router";
import { Option, Schema } from "effect";

import type { Draft } from "#/modules/compose/draft.ts";
import { conversationOf } from "#/modules/mail/draft-cache.ts";
import { placeOf } from "#/modules/mail/hidden-drafts.ts";
import { gmailQueryOf, MailSearch } from "#/modules/mail/mail-search.ts";
import { useOpenNext } from "#/modules/mail/use-leave-open.ts";

const searchOf = Schema.decodeUnknownOption(MailSearch);

/** Leaves the open conversation when the draft being deleted is all that is left in it; to call before it is hidden. */
export const useLeaveDraft = () => {
  const queryClient = useQueryClient();
  const matchRoute = useMatchRoute();
  const router = useRouter();
  const openNext = useOpenNext();

  return async (draft: Draft) => {
    const open = matchRoute({
      to: "/mail/u/$account/$folder/$conversation",
    });

    const held = conversationOf(queryClient, draft);

    if (
      open === false ||
      open.account !== draft.account ||
      placeOf(open.folder) !== placeOf(draft.home?.folder ?? "drafts") ||
      held?.messages.length !== 1 ||
      open.conversation !== held.id
    ) {
      return;
    }

    await openNext({
      account: draft.account,
      folder: open.folder,
      openId: held.id,
      query: searchOf(router.state.location.search).pipe(
        Option.map(gmailQueryOf),
        Option.getOrElse(() => "")
      ),
      targets: [held],
    });
  };
};
