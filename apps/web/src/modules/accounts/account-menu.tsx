import {
  RiAddLine,
  RiCheckLine,
  RiExpandUpDownLine,
  RiSettings3Line,
} from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";
import { Avatar, AvatarFallback } from "@courriel/ui/avatar";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@courriel/ui/menu";
import { SidebarMenuButton, useSidebar } from "@courriel/ui/sidebar";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { accountsQuery } from "#/modules/accounts/accounts-query.ts";
import { useAccountStates } from "#/modules/accounts/use-account-states.ts";
import { initialOf } from "#/modules/mail/correspondents.ts";

const AccountItem = ({
  email,
  isCurrent,
  isRefused,
  onGo,
  unread,
}: {
  readonly email: string;
  readonly isCurrent: boolean;
  readonly isRefused: boolean;
  readonly onGo: () => void;
  readonly unread: number;
}) => (
  <MenuItem
    onSelect={onGo}
    render={
      <Link
        aria-current={isCurrent ? "true" : undefined}
        params={{ account: email, folder: "inbox" }}
        to="/mail/u/$account/$folder"
      />
    }
  >
    <RiCheckLine aria-hidden className={isCurrent ? "" : "invisible"} />
    <span className="min-w-0 flex-1 truncate">{email}</span>
    {isRefused ? (
      <span className="text-destructive text-xs">{m.accounts_refused()}</span>
    ) : null}
    {isRefused || unread === 0 ? null : (
      <span className="text-xs tabular-nums">
        <span aria-hidden>{unread}</span>
        <span className="sr-only">
          {m.mail_unread_count({ count: unread })}
        </span>
      </span>
    )}
  </MenuItem>
);

export const AccountMenu = () => {
  const account = useAccount();
  const { setOpenMobile, state } = useSidebar();
  const { data: accounts = [] } = useQuery(accountsQuery());
  const states = useAccountStates(accounts);
  const isCollapsed = state === "collapsed";

  const closePanel = () => {
    setOpenMobile(false);
  };

  return (
    <Menu>
      <SidebarMenuButton
        aria-label={m.accounts_current({ email: account })}
        className={isCollapsed ? "justify-center px-0" : "min-w-0 flex-1 px-2"}
        render={<MenuTrigger />}
        tooltip={m.accounts_current({ email: account })}
      >
        <Avatar size="sm">
          <AvatarFallback>
            {initialOf({ address: account, name: "" })}
          </AvatarFallback>
        </Avatar>
        {isCollapsed ? null : (
          <>
            <span className="min-w-0 flex-1 truncate text-left text-xs">
              {account}
            </span>
            <RiExpandUpDownLine aria-hidden />
          </>
        )}
      </SidebarMenuButton>
      <MenuContent
        align={isCollapsed ? "end" : "start"}
        className="max-w-80"
        side={isCollapsed ? "right" : "top"}
      >
        {states.map((each) => (
          <AccountItem
            {...each}
            isCurrent={each.email === account}
            key={each.email}
            onGo={closePanel}
          />
        ))}
        <MenuSeparator />
        <MenuItem render={<Link to="/connect" />}>
          <RiAddLine aria-hidden />
          {m.accounts_add()}
        </MenuItem>
        <MenuItem render={<Link to="/settings" />}>
          <RiSettings3Line aria-hidden />
          {m.settings_title()}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
};
