import { useQueryClient } from "@tanstack/react-query";
import { Effect, Fiber } from "effect";
import { useEffect } from "react";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { conversationQuery } from "#/modules/mail/mail-queries.ts";

const READ_AHEAD = 10;

/**
 * Reads the first `ids` of a list of `folder` before the User opens one, one after the other, so that each opens at
 * once: on a phone, nothing points at a row before it opens. Give none while the list cannot be read.
 */
export const useReadAhead = (folder: string, ids: readonly string[]) => {
  const account = useAccount();
  const queryClient = useQueryClient();
  const first = ids.slice(0, READ_AHEAD).join("\n");

  useEffect(() => {
    const reading = Effect.runFork(
      Effect.forEach(
        first === "" ? [] : first.split("\n"),
        (id) =>
          Effect.tryPromise(
            async () =>
              await queryClient.query({
                ...conversationQuery(account, folder, id),
                staleTime: "static",
              })
          ).pipe(Effect.ignore),
        { discard: true }
      )
    );

    return () => {
      Effect.runFork(Fiber.interrupt(reading));
    };
  }, [account, first, folder, queryClient]);
};
