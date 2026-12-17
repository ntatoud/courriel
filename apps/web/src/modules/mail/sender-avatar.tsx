import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { Avatar, AvatarFallback, AvatarImage } from "@courriel/ui/avatar";
import { usePreference } from "@courriel/ui/preferences";

import { AccountAvatar } from "#/modules/accounts/account-avatar.tsx";
import { useAccount } from "#/modules/accounts/account-context.ts";
import { initialOf, isSame } from "#/modules/mail/correspondents.ts";
import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

const pictureOf = (account: string, address: string, authenticated: boolean) =>
  `/api/mail/sender-picture?${new URLSearchParams({
    account,
    address,
    ...(authenticated && { authenticated: "true" }),
  }).toString()}`;

export const SenderAvatar = ({
  message: { authenticated, from },
}: {
  readonly message: Pick<ConversationMessage, "authenticated" | "from">;
}) => {
  const account = useAccount();
  const { value } = usePreference(usePreferences().senderPictures);
  const address = from?.address ?? "";

  if (isSame(address, account)) {
    return <AccountAvatar account={account} />;
  }

  return (
    <Avatar>
      {value === "off" || address === "" ? null : (
        <AvatarImage
          alt=""
          className="bg-white"
          src={pictureOf(account, address, authenticated)}
        />
      )}
      <AvatarFallback>{initialOf(from)}</AvatarFallback>
    </Avatar>
  );
};
