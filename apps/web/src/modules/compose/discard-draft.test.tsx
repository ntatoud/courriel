import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import {
  ACCOUNTS,
  answers,
  CONVERSATIONS,
  grace,
  MAILBOX,
  message,
  renderMail,
  summary,
} from "#/lib/test-mail.tsx";
import { stubApi } from "#/lib/test-utils.tsx";
import { ComposeProvider } from "#/modules/compose/compose-provider.tsx";

const DISCARD = "/api/mail/drafts/discard";
const CHANGES = `${CONVERSATIONS}/changes`;
const FOLDERS = "/api/mail/folders";

const DONE = { status: 204 };

const draft = {
  ...message,
  attachments: [],
  draft: true,
  html: "<p>Half written</p>",
  messageId: "<half@example.com>",
  to: [grace],
  uid: 901,
  unread: false,
};

const blank = { ...draft, html: "", subject: "", to: [] };

const stubDraft = async ({
  answer = DONE,
  lags = false,
  received = [],
  written = draft,
}: {
  readonly answer?: { readonly status: number };
  readonly lags?: boolean;
  readonly received?: readonly (typeof message)[];
  readonly written?: typeof draft;
} = {}) => {
  await page.viewport(1280, 800);
  let isDown = false;
  let isKept = true;
  let lists = 0;
  let reads = 0;

  const invoice = () => {
    const messages = isKept ? [...received, written] : received;

    return messages.length === 0
      ? { body: { _tag: "ConversationNotFound" }, status: 404 }
      : {
          body: {
            folders: [],
            id: "1",
            messages,
            subject: `Invoice, read ${reads}`,
          },
          status: 200,
        };
  };

  const lunch = {
    body: {
      folders: [],
      id: "2",
      messages: [{ ...draft, messageId: "<lunch@example.com>", unread: true }],
      subject: "Lunch",
    },
    status: 200,
  };

  const list = (folder: string | undefined) => {
    lists += 1;

    const listed = {
      ...summary("1", "Invoice"),
      count: received.length,
      hasDraft: isKept,
      snippet: `Listed ${lists}`,
      unread: false,
    };

    return {
      conversations: [
        ...(isKept || (folder !== "drafts" && received.length > 0)
          ? [listed]
          : []),
        { ...summary("2", "Lunch"), count: 0, hasDraft: true },
      ],
      next: null,
    };
  };

  const folders = () => [
    {
      id: "drafts",
      name: "Drafts",
      role: "drafts",
      total: isKept ? 2 : 1,
      unread: 0,
    },
  ];

  const read = (path: string, folder: string | undefined) => {
    switch (path) {
      case `${CONVERSATIONS}/1`: {
        reads += 1;

        return invoice();
      }

      case CONVERSATIONS: {
        return { body: list(folder), status: 200 };
      }

      case FOLDERS: {
        return { body: folders(), status: 200 };
      }

      default: {
        return path === ACCOUNTS
          ? { body: answers.get(ACCOUNTS), status: 200 }
          : lunch;
      }
    }
  };

  const sent = stubApi(({ method, path, query }) => {
    if (isDown) {
      return { status: 502 };
    }

    if (method === "GET") {
      return read(path, query?.folder);
    }

    if (path !== DISCARD) {
      return DONE;
    }

    isKept = lags || answer !== DONE;
    isDown = answer !== DONE;

    return answer;
  });

  return {
    changes: () => sent.filter(({ path }) => path === CHANGES).length,
    discards: () => sent.filter(({ path }) => path === DISCARD).length,
    isReadAgain: async (act: () => Promise<void> | void) => {
      const nextList = lists + 1;
      const nextRead = reads + 1;
      await act();
      await expect
        .element(
          page.getByRole("heading", { name: `Invoice, read ${nextRead}` })
        )
        .toBeVisible();
      await expect.element(row.getByText(`Listed ${nextList}`)).toBeVisible();
    },
  };
};

const button = (name: string) =>
  page.getByRole("button", { exact: true, name });

const bin = button("Delete the draft");
const resume = button("Continue writing");
const composer = page.getByRole("dialog");
const row = page.getByRole("link", { name: /Invoice/u });
const draftMark = row.getByText("Draft", { exact: true });
const received = button("Hide the message from Grace Hopper");
const drafts = page.getByRole("link", { name: /^Drafts/u });

const deleteNow = page
  .getByRole("listitem")
  .filter({ hasText: "Draft deleted" })
  .getByRole("button", { name: "Close" });

const comeBack = () => {
  window.dispatchEvent(new Event("visibilitychange"));
};

const fromBin = async () => {
  await userEvent.click(bin);
};

const fromComposer = async () => {
  await userEvent.click(resume);
  await userEvent.click(
    composer.getByRole("button", { name: "Delete the draft" })
  );
  await expect.element(composer).not.toBeInTheDocument();
};

const isGone = async () => {
  await expect.element(resume).not.toBeInTheDocument();
  await expect.element(draftMark).not.toBeInTheDocument();
  await expect.element(drafts.getByText("1 in total")).toBeInTheDocument();
  await expect.element(received).toBeVisible();
  await expect.element(row).toBeVisible();
};

describe(ComposeProvider, () => {
  describe("a draft deleted from a conversation with other messages", () => {
    it.each([
      ["its bin", fromBin],
      ["the composer", fromComposer],
    ])(
      "leaves everywhere at once with %s, and no answer of Gmail brings it back",
      async (_from, discard) => {
        const gmail = await stubDraft({ lags: true, received: [message] });
        await renderMail(`${MAILBOX}/inbox/1`);
        await expect.element(draftMark).toBeVisible();
        await expect
          .element(drafts.getByText("2 in total"))
          .toBeInTheDocument();

        await discard();

        await isGone();
        expect(gmail.discards()).toBe(0);

        await gmail.isReadAgain(comeBack);
        await isGone();

        await gmail.isReadAgain(async () => {
          await userEvent.click(deleteNow);
        });

        expect(gmail.discards()).toBe(1);
        await expect.element(resume).not.toBeInTheDocument();
        await expect.element(draftMark).not.toBeInTheDocument();
      }
    );

    it("is back on Undo, still in Gmail", async () => {
      const gmail = await stubDraft({ received: [message] });
      await renderMail(`${MAILBOX}/inbox/1`);
      await userEvent.click(bin);
      await isGone();

      await userEvent.click(button("Undo"));

      await expect.element(composer.getByText("Half written")).toBeVisible();
      await expect.element(resume).toBeVisible();
      await expect.element(draftMark).toBeVisible();
      await expect.element(drafts.getByText("2 in total")).toBeInTheDocument();
      expect(gmail.discards()).toBe(0);
    });

    it("is back when Gmail does not delete it", async () => {
      await stubDraft({ answer: { status: 502 }, received: [message] });
      await renderMail(`${MAILBOX}/inbox/1`);
      await userEvent.click(bin);
      await isGone();

      await userEvent.click(deleteNow);

      await expect
        .element(page.getByText("Could not delete the draft."))
        .toBeVisible();
      await expect.element(resume).toBeVisible();
      await expect.element(draftMark).toBeVisible();
      await expect.element(drafts.getByText("2 in total")).toBeInTheDocument();
    });

    it("is deleted when nothing is written in it", async () => {
      const gmail = await stubDraft({ received: [message], written: blank });
      await renderMail(`${MAILBOX}/inbox/1`);

      await userEvent.click(bin);
      await isGone();
      await userEvent.click(deleteNow);

      await expect.poll(gmail.discards).toBe(1);
    });
  });

  describe("a draft deleted that was alone in its conversation", () => {
    it("leaves for the next conversation, and comes back to the list on Undo", async () => {
      await stubDraft();
      const router = await renderMail(`${MAILBOX}/drafts/1`);
      await expect.element(row).toBeVisible();

      await userEvent.click(bin);

      await expect.element(row).not.toBeInTheDocument();
      await expect
        .poll(() => router.state.location.pathname)
        .toBe(`${MAILBOX}/drafts/2`);

      await userEvent.click(button("Undo"));

      await expect.element(row).toBeVisible();
    });

    it("comes back to the list when Gmail is out of reach, the next one read meanwhile", async () => {
      const gmail = await stubDraft({ answer: { status: 502 } });
      await renderMail(`${MAILBOX}/drafts/1`);
      await expect.element(row).toBeVisible();
      await userEvent.click(bin);
      await expect.element(row).not.toBeInTheDocument();
      await expect.poll(gmail.changes).toBe(1);

      await userEvent.click(deleteNow);

      await expect
        .element(page.getByText("Could not delete the draft."))
        .toBeVisible();
      await expect.element(row).toBeVisible();
      await expect.element(drafts.getByText("2 in total")).toBeInTheDocument();
    });

    it("leaves nothing to open in its place", async () => {
      const gmail = await stubDraft();
      const router = await renderMail(`${MAILBOX}/drafts/1`);
      await expect.element(row).toBeVisible();
      await userEvent.click(bin);
      await expect.element(row).not.toBeInTheDocument();
      await userEvent.click(deleteNow);
      await expect.poll(gmail.discards).toBe(1);

      await router.navigate({ to: `${MAILBOX}/drafts/1` });

      await expect
        .element(page.getByText("No conversation open"))
        .toBeVisible();
      await expect.element(row).not.toBeInTheDocument();
    });
  });
});
