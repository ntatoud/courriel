import { useQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef } from "react";

import { usePreference } from "@courriel/ui/preferences";

import { api } from "#/lib/api.ts";
import { namesOf } from "#/modules/mail/correspondents.ts";
import { foldersQuery } from "#/modules/mail/mail-queries.ts";
import { badgeApp } from "#/modules/notifications/app-badge.ts";
import { markTitle } from "#/modules/notifications/mark-title.ts";
import { newMailIn } from "#/modules/notifications/new-mail.ts";
import { notify, permissionNow } from "#/modules/notifications/notify.ts";
import { useOpenedNotice } from "#/modules/notifications/use-opened-notice.ts";
import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

const INBOX = "inbox";

const MOST_AT_ONCE = 3;

/** Says what waits in the inbox outside the page: in the tab, on the app's icon, and in a notification for new mail while the User looks elsewhere. */
export const MailWatch = ({ email }: { readonly email: string }) => {
  const { history } = useRouter();
  const { value } = usePreference(usePreferences().notifications);
  const { data: folders } = useQuery(foldersQuery());
  const since = useRef<Date | null>(null);
  const unread = folders?.find(({ id }) => id === INBOX)?.unread ?? 0;

  useOpenedNotice();

  const open = (path: string) => {
    history.push(path);
  };

  const tell = useEffectEvent(async () => {
    const { current } = since;
    since.current = new Date();

    const isWanted = value === "on" && permissionNow() === "granted";

    if (current === null || document.hasFocus() || !isWanted) {
      return;
    }

    try {
      const { conversations } = await api.mail.conversations.fetch({
        query: { folder: INBOX },
      });

      const told = newMailIn(conversations, current)
        .slice(0, MOST_AT_ONCE)
        .map(({ id, senders, snippet, subject }) => ({
          body: [subject, snippet].filter(Boolean).join("\n"),
          path: `/mail/${INBOX}/${id}`,
          title: namesOf(senders.slice(-1), email),
        }));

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
    void badgeApp(unread);

    return markTitle(unread);
  }, [unread]);

  useEffect(() => {
    if (folders !== undefined) {
      void tell();
    }
  }, [folders]);

  return null;
};
