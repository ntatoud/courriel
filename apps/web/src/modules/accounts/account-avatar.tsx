import { useQuery } from "@tanstack/react-query";
import type { ComponentProps } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@courriel/ui/avatar";

import { accountColor } from "#/modules/accounts/account-color.ts";
import { useAccountPicture } from "#/modules/accounts/account-picture.ts";
import { accountsQuery } from "#/modules/accounts/accounts-query.ts";
import { initialOf } from "#/modules/mail/correspondents.ts";

/** The picture the User gave an account, else the initial of its address on its color. Only beside the address: a screen reader hears nothing. */
export const AccountAvatar = ({
  account,
  size,
}: {
  readonly account: string;
} & Pick<ComponentProps<typeof Avatar>, "size">) => {
  const picture = useAccountPicture(account);
  const { data: accounts = [] } = useQuery(accountsQuery());

  return (
    <Avatar aria-hidden size={size}>
      {picture === null ? (
        <AvatarFallback tint={accountColor(account, accounts)}>
          {initialOf({ address: account, name: "" })}
        </AvatarFallback>
      ) : (
        <AvatarImage alt="" src={picture.copy} />
      )}
    </Avatar>
  );
};
