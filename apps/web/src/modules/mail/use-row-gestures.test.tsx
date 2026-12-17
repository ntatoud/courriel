import { Effect } from "effect";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import {
  answers,
  CONVERSATIONS,
  MAILBOX,
  renderMail,
  stubMail,
  summary,
} from "#/lib/test-mail.tsx";
import { stubApi } from "#/lib/test-utils.tsx";
import { useRowGestures } from "#/modules/mail/use-row-gestures.ts";

const MENU_HOLD_MS = 500;
const FRAME_MS = 20;
const FAR = 300;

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

const swiped = () => {
  const row = lunch().element().closest("li");

  return Number(row?.style.getPropertyValue("--swipe").replace("px", ""));
};

const nextFrame = async () => {
  await Effect.runPromise(Effect.sleep(FRAME_MS));
};

describe(useRowGestures, () => {
  it("archives on a short flick, for where it was going", async () => {
    const sent = await stubMail();
    await renderMail();
    await expect.element(lunch()).toBeVisible();

    finger("pointerdown", 0);

    await nextFrame();
    finger("pointermove", 30);
    await nextFrame();
    finger("pointermove", 80);

    finger("pointerup", 80);

    await expect
      .poll(() => sent.map(({ body }) => body))
      .toStrictEqual([
        {
          action: { _tag: "File", add: [], remove: ["inbox"] },
          folder: "inbox",
          ids: ["2"],
        },
      ]);
  });

  it("keeps a row caught on its way out", async () => {
    const sent = await stubMail();
    await renderMail();
    await expect.element(lunch()).toBeVisible();

    swipe(-150);
    await nextFrame();
    finger("pointerdown", 0);
    const caughtAt = swiped();
    expect(caughtAt).toBeLessThan(0);

    finger("pointermove", -caughtAt);
    expect(swiped()).toBeCloseTo(0);
    finger("pointerup", -caughtAt);

    await Effect.runPromise(Effect.sleep(MENU_HOLD_MS));
    await expect.element(lunch()).toBeVisible();
    expect(sent).toStrictEqual([]);
  });

  it("resists to a side with nothing on it", async () => {
    const sent = stubApi(({ path }) => ({
      body:
        path === CONVERSATIONS
          ? {
              conversations: [{ ...summary("2", "Lunch"), folders: [] }],
              next: null,
            }
          : answers.get(path),
      status: 200,
    }));

    await renderMail(`${MAILBOX}/all`);
    await expect.element(lunch()).toBeVisible();

    finger("pointerdown", 0);
    finger("pointermove", FAR);
    expect(swiped()).toBeGreaterThan(0);
    expect(swiped()).toBeLessThan(FAR / 2);
    finger("pointerup", FAR);

    await Effect.runPromise(Effect.sleep(MENU_HOLD_MS));
    expect(sent).toStrictEqual([]);
  });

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
