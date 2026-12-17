import { http } from "msw";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { MAILBOX, renderMail, stubMail } from "#/lib/test-mail.tsx";
import { worker } from "#/lib/test-worker.ts";
import { SettingsDialog } from "#/modules/settings/settings-dialog.tsx";

const loseFiles = (names: readonly string[]) => {
  const lost = new Set(names);

  worker.use(
    ...names.map((name) =>
      http.get(`*/${name}`, () =>
        lost.has(name) ? Response.error() : undefined
      )
    )
  );
  onTestFinished(() => {
    worker.resetHandlers();
  });

  return lost;
};

const settings = page.getByRole("dialog", { name: "Settings" });
const refusal = settings.getByRole("alert");
const again = settings.getByRole("button", { name: "Try again" });

const mail = page.getByRole("link", { includeHidden: true, name: /Lunch/u });

describe(SettingsDialog, () => {
  it("keeps the mail when a file of its own cannot load, and loads it on Try again", async () => {
    await stubMail();
    const lost = loseFiles(["group-settings.tsx", "signature-editor.tsx"]);
    await renderMail(`${MAILBOX}/inbox?settings=writing`);

    await expect
      .element(refusal)
      .toHaveTextContent("Could not load the settings.Try again");
    await expect.element(mail).toBeInTheDocument();

    lost.delete("group-settings.tsx");
    await again.click();
    await expect
      .element(refusal)
      .toHaveTextContent("Could not load the signature.Try again");
    await expect.element(mail).toBeInTheDocument();

    lost.delete("signature-editor.tsx");
    await again.click();
    await expect
      .element(settings.getByRole("textbox", { name: "Signature" }))
      .toBeVisible();
    await expect.element(refusal).not.toBeInTheDocument();
  });
});
