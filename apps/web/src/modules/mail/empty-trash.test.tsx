import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import {
  answers,
  bills,
  CONVERSATIONS,
  MAILBOX,
  readChange,
  renderMail,
  summary,
} from "#/lib/test-mail.tsx";
import { heldBack, stubApi } from "#/lib/test-utils.tsx";
import { useEmptyTrash } from "#/modules/mail/use-empty-trash.ts";

const CHANGES = `${CONVERSATIONS}/changes`;
const IDS = "/api/mail/conversation-ids";

const trashed = (id: string, subject: string) => ({
  ...summary(id, subject),
  folders: ["trash"],
  unread: false,
  unreadIn: [],
});

const trash = {
  id: "trash",
  name: "Trash",
  role: "trash",
  total: 3,
  unread: 0,
};

const stubTrash = async (named?: Promise<void>) => {
  await page.viewport(1280, 800);
  const gone = new Set<string>();

  return stubApi(({ body, path, query }) => {
    if (path === CHANGES) {
      for (const id of readChange(body).ids) {
        gone.add(id);
      }

      return { status: 204 };
    }

    if (path === IDS) {
      expect(query?.withoutUnread).toBe("true");

      return {
        after: named,
        body: [
          { id: "1", messages: ["1-a", "1-b"], unread: [] },
          { id: "2", messages: ["2-a"], unread: [] },
        ].filter(({ id }) => !gone.has(id)),
        status: 200,
      };
    }

    if (path === CONVERSATIONS) {
      return {
        body: {
          conversations: [
            trashed("1", "Old invoice"),
            trashed("2", "Spam-ish"),
          ].filter(({ id }) => !gone.has(id)),
          next: null,
        },
        status: 200,
      };
    }

    if (path === "/api/mail/folders") {
      return { body: [trash, bills], status: 200 };
    }

    return { body: answers.get(path), status: 200 };
  });
};

const empty = page.getByRole("button", { exact: true, name: "Empty Trash" });

describe(useEmptyTrash, () => {
  it("deletes for good what it counted, only once the User agrees", async () => {
    const gmail = heldBack();
    const sent = await stubTrash(gmail.until);
    await renderMail(`${MAILBOX}/trash`);

    await userEvent.click(empty.first());
    await expect
      .element(page.getByText("Counting the conversations in Trash…"))
      .toBeVisible();
    gmail.letGo();
    await expect
      .element(page.getByText(/Conversations to delete for good: 2\./u))
      .toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Cancel" }));
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    expect(sent).toStrictEqual([]);

    await userEvent.click(empty.last());
    await userEvent.click(
      page.getByRole("alertdialog").getByRole("button", { name: "Empty Trash" })
    );

    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        {
          action: { _tag: "Delete" },
          folder: "trash",
          ids: ["1", "2"],
          messages: ["1-a", "1-b", "2-a"],
        },
      ]);
    await expect
      .element(page.getByText("Deleted for good from Trash: 2"))
      .toBeVisible();
    await expect.element(page.getByText("Old invoice")).not.toBeInTheDocument();
  });
});
