import { Deferred, Effect } from "effect";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { MAILBOX, renderMail, stubMail } from "#/lib/test-mail.tsx";
import { TriageProvider } from "#/modules/mail/triage-provider.tsx";

const FAILED = { status: 500 } as const;

const held = () => {
  const answered = Effect.runSync(Deferred.make<typeof FAILED>());

  const release = () => {
    Effect.runSync(Deferred.succeed(answered, FAILED));
  };

  onTestFinished(release);

  return {
    answer: async () => await Effect.runPromise(Deferred.await(answered)),
    release,
  };
};

const row = (name: RegExp) => page.getByRole("link", { name });

const inMain = (name: string) =>
  page.getByRole("main").getByRole("button", { name });

describe(TriageProvider, () => {
  it("marks a conversation read once it is open", async () => {
    const sent = await stubMail();

    await renderMail(`${MAILBOX}/inbox/1`);

    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        {
          action: { _tag: "MarkRead", read: true },
          folder: "inbox",
          ids: ["1"],
        },
      ]);
  });

  it("archives the open conversation before Gmail answers, and opens the next", async () => {
    await stubMail(held().answer);
    const router = await renderMail(`${MAILBOX}/inbox/1`);
    await expect.element(row(/Invoice/u)).toBeVisible();

    await userEvent.click(inMain("Archive"));

    await expect.element(row(/Invoice/u)).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${MAILBOX}/inbox/2`);
  });

  it("brings an archived conversation back on Undo", async () => {
    const sent = await stubMail();
    await renderMail();

    await userEvent.hover(row(/Lunch/u));
    await userEvent.click(page.getByRole("button", { name: "Archive" }));
    await userEvent.click(page.getByRole("button", { name: "Undo" }));

    await expect.element(row(/Lunch/u)).toBeVisible();
    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        {
          action: { _tag: "File", add: [], remove: ["inbox"] },
          folder: "inbox",
          ids: ["2"],
        },
        {
          action: { _tag: "File", add: ["inbox"], remove: [] },
          folder: "all",
          ids: ["2"],
        },
      ]);
  });

  it("puts back what Gmail refused to move, and says so", async () => {
    const gmail = held();
    await stubMail(gmail.answer);
    await renderMail();

    await userEvent.hover(row(/Lunch/u));
    await userEvent.click(page.getByRole("button", { name: "Move to Trash" }));
    await expect.element(row(/Lunch/u)).not.toBeInTheDocument();

    gmail.release();

    await expect
      .element(page.getByText("Gmail did not take the change. Try again."))
      .toBeVisible();
    await expect.element(row(/Lunch/u)).toBeVisible();
  });

  it("files every conversation between two ticked with Shift under a label", async () => {
    const sent = await stubMail();
    await renderMail();

    const boxes = page.getByRole("checkbox", {
      name: "Select the conversation",
    });

    await userEvent.hover(row(/Invoice/u));
    await userEvent.click(boxes.first());
    await userEvent.click(boxes.last(), { modifiers: ["Shift"] });
    await expect
      .element(page.getByRole("status", { name: "3 selected" }))
      .toBeVisible();

    await userEvent.click(page.getByRole("button", { name: "More actions" }));
    await userEvent.click(page.getByRole("menuitem", { name: "Move to" }));
    await userEvent.click(page.getByRole("menuitem", { name: "Work/Bills" }));

    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        {
          action: {
            _tag: "File",
            add: ["label:Work/Bills"],
            remove: ["inbox"],
          },
          folder: "inbox",
          ids: ["1", "2", "3"],
        },
      ]);
  });

  it("asks before it deletes for good", async () => {
    const sent = await stubMail();
    await renderMail(`${MAILBOX}/trash`);

    await userEvent.hover(row(/Lunch/u));
    await userEvent.click(
      page.getByRole("checkbox", { name: "Select the conversation" }).nth(1)
    );
    await userEvent.click(
      page.getByRole("button", { name: "Delete for good" })
    );
    await userEvent.click(page.getByRole("button", { name: "Cancel" }));
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    expect(sent).toStrictEqual([]);

    await userEvent.click(
      page.getByRole("button", { name: "Delete for good" })
    );
    await userEvent.click(
      page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Delete for good" })
    );

    await expect.element(row(/Lunch/u)).not.toBeInTheDocument();
  });

  it("answers and files a conversation from a right-click, without opening it", async () => {
    const sent = await stubMail();
    const router = await renderMail();

    await userEvent.click(row(/Lunch/u), { button: "right" });
    await userEvent.click(page.getByRole("menuitem", { name: "Reply" }));
    await expect
      .element(page.getByRole("dialog").getByText("grace@example.com").first())
      .toBeVisible();

    await userEvent.click(row(/Lunch/u), { button: "right" });
    await userEvent.click(page.getByRole("menuitem", { name: "Move to" }));
    await userEvent.click(page.getByRole("menuitem", { name: "Work/Bills" }));

    await expect.element(row(/Lunch/u)).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${MAILBOX}/inbox`);
    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        {
          action: {
            _tag: "File",
            add: ["label:Work/Bills"],
            remove: ["inbox"],
          },
          folder: "inbox",
          ids: ["2"],
        },
      ]);
  });

  it("acts on the whole selection from a right-click in it, on one row outside it", async () => {
    const sent = await stubMail();
    await renderMail();

    const boxes = page.getByRole("checkbox", {
      name: "Select the conversation",
    });

    await userEvent.hover(row(/Invoice/u));
    await userEvent.click(boxes.first());
    await userEvent.click(boxes.nth(1));

    await userEvent.click(row(/Photos/u), { button: "right" });
    await expect
      .element(page.getByRole("menuitem", { name: "Forward" }))
      .toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();

    await userEvent.click(row(/Lunch/u), { button: "right" });
    await userEvent.click(
      page.getByRole("menuitem", { name: "Move to Trash" })
    );

    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        { action: { _tag: "Trash" }, folder: "inbox", ids: ["1", "2"] },
      ]);
  });
});
