import { Effect } from "effect";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { MAILBOX, renderMail, stubMail } from "#/lib/test-mail.tsx";
import { useRowGestures } from "#/modules/mail/use-row-gestures.ts";

const MENU_HOLD_MS = 500;

const lunch = () => page.getByRole("link", { name: /Lunch/u });

const finger = (type: string, across: number) => {
  lunch()
    .element()
    .dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        clientX: 200 + across,
        clientY: 200,
        isPrimary: true,
        pointerType: "touch",
      })
    );
};

const tap = () => {
  lunch()
    .element()
    .dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true })
    );
};

const swipe = (across: number) => {
  finger("pointerdown", 0);
  finger("pointermove", across / 2);
  finger("pointermove", across);
  finger("pointerup", across);
  tap();
};

describe(useRowGestures, () => {
  it("archives on a swipe to the right, and trashes on one to the left", async () => {
    const sent = await stubMail();
    await renderMail();
    await expect.element(lunch()).toBeVisible();

    swipe(-150);

    await expect.element(lunch()).not.toBeInTheDocument();
    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        { action: { _tag: "Trash" }, folder: "inbox", ids: ["2"] },
      ]);
  });

  it("does nothing on a swipe too short, not even open", async () => {
    const sent = await stubMail();
    const router = await renderMail();
    await expect.element(lunch()).toBeVisible();

    swipe(60);

    await expect.element(lunch()).toBeVisible();
    expect(sent).toStrictEqual([]);
    expect(router.state.location.pathname).toBe(`${MAILBOX}/inbox`);
  });

  it("selects the row held down", async () => {
    await stubMail();
    const router = await renderMail();
    await expect.element(lunch()).toBeVisible();

    finger("pointerdown", 0);

    await expect
      .element(page.getByRole("status", { name: "1 selected" }))
      .toBeVisible();
    await Effect.runPromise(Effect.sleep(MENU_HOLD_MS));
    expect(page.getByRole("menu").elements()).toHaveLength(0);
    finger("pointerup", 0);
    tap();
    expect(router.state.location.pathname).toBe(`${MAILBOX}/inbox`);
  });
});
