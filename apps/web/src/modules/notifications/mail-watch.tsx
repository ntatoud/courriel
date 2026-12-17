import { useQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef } from "react";

import { m } from "@courriel/i18n/messages";
import { usePreference } from "@courriel/ui/preferences";

import { api } from "#/lib/api.ts";
import type { Account } from "#/modules/accounts/account.ts";
import {
  unreadIn,
  useAccountStates,
} from "#/modules/accounts/use-account-states.ts";
import { namesOf } from "#/modules/mail/correspondents.ts";
import { foldersQuery, listingOf } from "#/modules/mail/mail-queries.ts";
import { badgeApp } from "#/modules/notifications/app-badge.ts";
import { markTitle } from "#/modules/notifications/mark-title.ts";
import { newMailIn } from "#/modules/notifications/new-mail.ts";
import { notify, permissionNow } from "#/modules/notifications/notify.ts";
import { useOpenedNotice } from "#/modules/notifications/use-opened-notice.ts";
import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";
import { useGrouped } from "#/modules/preferences/use-grouped.ts";

const INBOX = "inbox";

const MOST_AT_ONCE = 3;

const AccountWatch = ({
  account,
  isAlone,
  isShown,
}: {
  readonly account: string;
  readonly isAlone: boolean;
  readonly isShown: boolean;
}) => {
  const { buildLocation, history } = useRouter();
  const { value } = usePreference(usePreferences().notifications);
  const grouped = useGrouped();
  const { data: folders } = useQuery(foldersQuery(account, grouped));
  const since = useRef<Date | null>(null);

  const open = (path: string) => {
    history.push(path);
  };

  const tell = useEffectEvent(async () => {
    const { current } = since;
    since.current = new Date();

    const isWanted = value === "on" && permissionNow() === "granted";
    const isSeen = isShown && document.hasFocus();

    if (current === null || isSeen || !isWanted) {
      return;
    }

    try {
      const { conversations } = await api.mail.conversations.fetch({
        query: {
          ...listingOf(account, INBOX, "", grouped),
          background: "true",
        },
      });

      const told = newMailIn(conversations, current)
        .slice(0, MOST_AT_ONCE)
        .map(({ id, senders, snippet, subject }) => {
          const sender = namesOf(senders.slice(-1), account);

          return {
            body: [subject, snippet].filter(Boolean).join("\n"),
            path: buildLocation({
              params: { account, conversation: id, folder: INBOX },
              to: "/mail/u/$account/$folder/$conversation",
            }).href,
            title: isAlone
              ? sender
              : m.notifications_title({ account, name: sender }),
          };
        });

      await Promise.all(
        told.map(async (notice) => {
          await notify(notice, open);
        })
      );
    } catch {
      since.current = current;
    }
  });

  useEffect(() => {
    if (folders !== undefined) {
      void tell();
    }
  }, [folders]);

  return null;
};

/** Says what waits in every inbox outside the page: in the tab, on the app's icon, and in a notification for new mail the User does not have in sight. */
export const MailWatch = ({
  accounts,
  shown,
}: {
  readonly accounts: readonly Account[];
  readonly shown: string;
}) => {
  const unread = unreadIn(useAccountStates(accounts));

  useOpenedNotice();

  useEffect(() => {
    void badgeApp(unread);

    return markTitle(unread);
  }, [unread]);

  return accounts.map(({ email }) => (
    <AccountWatch
      account={email}
      isAlone={accounts.length === 1}
      isShown={email === shown}
      key={email}
    />
  ));
};
