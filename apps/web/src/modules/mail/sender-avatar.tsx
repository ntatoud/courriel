import type { Correspondent } from "@courriel/contracts/mail/correspondent";
import { Avatar, AvatarFallback } from "@courriel/ui/avatar";

import { AccountAvatar } from "#/modules/accounts/account-avatar.tsx";
import { useAccount } from "#/modules/accounts/account-context.ts";
import { initialOf, isSame } from "#/modules/mail/correspondents.ts";

export const SenderAvatar = ({
  from,
}: {
  readonly from: typeof Correspondent.Type | null;
}) => {
  const account = useAccount();

  return from !== null && isSame(from.address, account) ? (
    <AccountAvatar account={account} />
  ) : (
    <Avatar>
      <AvatarFallback>{initialOf(from)}</AvatarFallback>
    </Avatar>
  );
};
