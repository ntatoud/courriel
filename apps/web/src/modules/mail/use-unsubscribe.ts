import { Effect } from "effect";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { useMutation } from "@courriel/effect-query/use-mutation";
import { m } from "@courriel/i18n/messages";
import { useConfirm } from "@courriel/ui/alert-dialog";
import { toast } from "@courriel/ui/toast";

import { api } from "#/lib/api.ts";
import { useAccount } from "#/modules/accounts/account-context.ts";
import { fullName } from "#/modules/mail/correspondents.ts";

export interface Leaving {
  readonly email: string;
  readonly name: string;
  readonly way: NonNullable<ConversationMessage["unsubscribe"]>;
}

/** Asks the sender of a message of `folder` to take the User off its list, once they confirm it. The page of a sender opens from the dialog itself. */
export const useUnsubscribe = ({
  folder,
  isOffline,
}: {
  readonly folder: string;
  readonly isOffline: boolean;
}) => {
  const account = useAccount();
  const confirm = useConfirm<Leaving>();
  const { mutate } = useMutation(api.mail.unsubscribe.mutationOptions());

  const request = async (uid: number, name: string) => {
    const id = toast.loading(m.mail_unsubscribe_sending({ name }));

    const isSent = await Effect.runPromise(
      mutate({ params: { uid }, query: { account, folder } }).pipe(
        Effect.match({ onFailure: () => false, onSuccess: () => true })
      )
    );

    if (isSent) {
      toast.success(m.mail_unsubscribe_sent({ name }), { id });
    } else {
      toast.error(m.mail_unsubscribe_failed({ name }), {
        action: {
          label: m.common_try_again(),
          onAction: () => {
            void request(uid, name);
          },
        },
        id,
      });
    }
  };

  const unsubscribe = async ({
    from,
    uid,
    unsubscribe: way,
  }: ConversationMessage) => {
    if (isOffline || way === null) {
      return;
    }

    const name = fullName(from, account);

    if ((await confirm({ email: account, name, way })) && way._tag !== "Page") {
      await request(uid, name);
    }
  };

  return { confirm, unsubscribe };
};
