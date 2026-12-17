import { RiNewspaperLine } from "@remixicon/react";
import { Link } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";
import { SidebarMenuButton, useSidebar } from "@courriel/ui/sidebar";

import { useAccount } from "#/modules/accounts/account-context.ts";

export const SubscriptionsLink = () => {
  const account = useAccount();
  const { setOpenMobile, state } = useSidebar();

  return (
    <SidebarMenuButton
      onClick={() => {
        setOpenMobile(false);
      }}
      render={<Link params={{ account }} to="/mail/u/$account/subscriptions" />}
      tooltip={m.subscriptions_title()}
    >
      <RiNewspaperLine aria-hidden />
      {state === "expanded" ? (
        <span className="min-w-0 flex-1 truncate">
          {m.subscriptions_title()}
        </span>
      ) : null}
    </SidebarMenuButton>
  );
};
