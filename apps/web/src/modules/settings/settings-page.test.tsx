import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { cleanup } from "vitest-browser-react";

import {
  CONVERSATIONS,
  message,
  renderMail,
  stubMail,
} from "#/lib/test-mail.tsx";
import { renderRoutes } from "#/lib/test-utils.tsx";
import { SettingsPage } from "#/modules/settings/settings-page.tsx";

const body = page.getByRole("textbox", { exact: true, name: "Message" });
const composer = page.getByRole("dialog");

const sign = async () => {
  await renderRoutes({ "/": SettingsPage });
  await userEvent.fill(
    page.getByRole("textbox", { name: "Signature" }),
    "Ada\nAnalytical Engines"
  );
  await cleanup();
};

describe(SettingsPage, () => {
  it("signs a new message and a reply, and keeps no draft of a signature alone", async () => {
    const sent = await stubMail();
    await sign();
    await renderMail("/mail/inbox/1");

    await expect
      .element(page.getByRole("button", { exact: true, name: "Reply" }))
      .toBeVisible();
    await userEvent.keyboard("r");
    await expect.element(body).toHaveTextContent("AdaAnalytical Engines");
    await userEvent.keyboard("{Escape}");
    await expect.element(composer).not.toBeInTheDocument();

    await userEvent.keyboard("c");
    await expect.element(body).toHaveTextContent("AdaAnalytical Engines");
    await userEvent.click(body);
    await userEvent.keyboard("x{Backspace}{Escape}");
    await expect.element(composer).not.toBeInTheDocument();

    expect(sent.filter(({ path }) => path.includes("drafts"))).toStrictEqual(
      []
    );
  });

  it("holds back the images of the web until asked", async () => {
    await stubMail(
      undefined,
      new Map([
        [
          `${CONVERSATIONS}/1`,
          {
            folders: ["inbox"],
            id: "1",
            messages: [
              { ...message, html: '<img src="https://track.example/1.gif">' },
            ],
            subject: "Invoice",
          },
        ],
      ])
    );
    await renderRoutes({ "/": SettingsPage });
    await userEvent.click(
      page.getByRole("switch", { name: "Images in messages" })
    );
    await cleanup();
    await renderMail("/mail/inbox/1");

    const frame = page.getByTitle("Content of the message");
    await expect
      .element(frame)
      .toHaveAttribute("srcdoc", expect.stringContaining("img-src data:;"));
    await userEvent.click(page.getByRole("button", { name: "Show images" }));

    await expect
      .element(frame)
      .toHaveAttribute(
        "srcdoc",
        expect.stringContaining("img-src data: https:;")
      );
  });
});
