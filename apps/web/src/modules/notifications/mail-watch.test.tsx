import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { cleanup } from "vitest-browser-react";

import { answers, me, stubMail } from "#/lib/test-mail.tsx";
import { renderRoutes, stubApi } from "#/lib/test-utils.tsx";
import { MailWatch } from "#/modules/notifications/mail-watch.tsx";
import { NotificationsSetting } from "#/modules/notifications/notifications-setting.tsx";

const FOLDERS = "/api/mail/folders";

const inbox = { id: "inbox", name: "INBOX", role: "inbox", total: 9 };

const Watched = () => (
  <>
    <title>Inbox</title>
    <MailWatch accounts={[{ email: me.address }]} shown={me.address} />
  </>
);

describe(MailWatch, () => {
  it("counts the unread mail in the tab, until it goes", async () => {
    await stubMail();
    await renderRoutes({ "/": Watched });

    await expect.poll(() => document.title).toBe("(1) Inbox");

    await cleanup();

    expect(document.title).not.toContain("(1)");
  });

  it("leaves the mail set apart out of the count", async () => {
    stubApi(({ path, query }) =>
      path === FOLDERS
        ? {
            body: [{ ...inbox, unread: query?.grouped === undefined ? 6 : 1 }],
            status: 200,
          }
        : { body: answers.get(path), status: 200 }
    );
    await renderRoutes({ "/": Watched });

    await expect.poll(() => document.title).toBe("(1) Inbox");
  });
});

describe(NotificationsSetting, () => {
  it("says what to do where the browser blocks them", async () => {
    await renderRoutes({ "/": NotificationsSetting });

    await expect
      .element(page.getByRole("switch", { name: "New mail notifications" }))
      .toBeDisabled();
    await expect.element(page.getByText(/blocks notifications/u)).toBeVisible();
  });
});
