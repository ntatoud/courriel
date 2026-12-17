import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { nameBesideAddress } from "#/modules/mail/correspondents.ts";

/** In full, whatever its length: the end of an address is what gives a forged sender away. */
export const SenderAddress = ({
  from,
}: {
  readonly from: ConversationMessage["from"];
}) => {
  const account = useAccount();

  return from === null ||
    from.address === "" ||
    nameBesideAddress(from, account) === null ? null : (
    <span className="text-muted-foreground order-last min-w-0 basis-full text-xs wrap-anywhere md:order-none md:flex-1 md:basis-0">
      {from.address}
    </span>
  );
};
