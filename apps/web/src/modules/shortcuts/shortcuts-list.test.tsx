import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { cleanup } from "vitest-browser-react";

import { MAILBOX, renderMail, stubMail } from "#/lib/test-mail.tsx";
import { renderRoutes } from "#/lib/test-utils.tsx";
import { SettingsPage } from "#/modules/settings/settings-page.tsx";
import { ShortcutsList } from "#/modules/shortcuts/shortcuts-list.tsx";

const keyOf = (name: string) =>
  page.getByRole("button", { name: `Change the key of “${name}”` });

const record = async (name: string, keys: string) => {
  await userEvent.click(keyOf(name));
  await userEvent.keyboard(keys);
};

const openSettings = async () => {
  const sent = await stubMail();
  await renderRoutes({ "/": SettingsPage });

  return sent;
};

const archived = (id: string) => ({
  action: { _tag: "File", add: [], remove: ["inbox"] },
  folder: "inbox",
  ids: [id],
});

describe(ShortcutsList, () => {
  it("gives the mail, its hints and its help the key recorded, and takes the old one away", async () => {
    const sent = await openSettings();
    await record("Archive", "y{Enter}");
    await expect.element(keyOf("Archive")).toHaveAccessibleDescription("Y");
    await record("Go to Inbox", "hi");
    await expect
      .element(keyOf("Go to Inbox"))
      .toHaveAccessibleDescription("H I");
    await cleanup();

    await renderMail(`${MAILBOX}/inbox/1`);
    const archive = page.getByRole("button", { name: "Archive" }).last();
    await userEvent.hover(archive);
    await expect
      .element(page.getByRole("tooltip", { name: "Archive Y" }))
      .toBeVisible();

    await userEvent.keyboard("?");
    const help = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect.element(help.getByText("H I", { exact: true })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(help).not.toBeInTheDocument();

    await userEvent.keyboard("e");
    await userEvent.keyboard("y");
    await expect
      .poll(() =>
        sent
          .map(({ body }) => body)
          .filter((body) => JSON.stringify(body).includes("File"))
      )
      .toStrictEqual([archived("1")]);
  });

  it.each([
    {
      by: "“Next conversation” already uses J.",
      keys: "j{Enter}",
      name: "Archive",
    },
    { by: "“Next conversation” already uses J.", keys: "jx", name: "Archive" },
    {
      by: "“Go to All mail” already uses G A.",
      keys: "g{Enter}",
      name: "Archive",
    },
    {
      by: "This key cannot change what it does. Choose another one.",
      keys: "{ArrowDown}{Enter}",
      name: "Archive",
    },
    {
      by: "You would type this key in your message. Add Ctrl or Cmd to it.",
      keys: "s{Enter}",
      name: "Send",
    },
  ])(
    "refuses $keys to $name, then takes another",
    async ({ by, keys, name }) => {
      await openSettings();

      await record(name, keys);
      await expect.element(page.getByRole("alert").getByText(by)).toBeVisible();

      await userEvent.keyboard("{Control>}j{/Control}{Enter}");
      await expect.element(page.getByText(by)).not.toBeInTheDocument();
      await expect.element(keyOf(name)).toHaveAccessibleDescription(/J$/u);
    }
  );

  it("leaves a shortcut without a key, and gives its first one back unless another took it", async () => {
    await openSettings();
    await userEvent.click(
      page.getByRole("button", { name: "Remove the key of “Archive”" })
    );
    await expect
      .element(keyOf("Archive"))
      .toHaveAccessibleDescription("No key");

    await record("Star", "e{Enter}");

    const reset = page.getByRole("button", {
      name: "Give “Archive” its first key back",
    });

    await userEvent.click(reset);
    await expect
      .element(page.getByText("“Star” already uses E."))
      .toBeVisible();
    await expect
      .element(keyOf("Archive"))
      .toHaveAccessibleDescription("No key");

    await userEvent.click(
      page.getByRole("button", { name: "Reset all shortcuts" })
    );
    await expect.element(keyOf("Archive")).toHaveAccessibleDescription("E");
    await expect.element(keyOf("Star")).toHaveAccessibleDescription("S");
  });

  it("forgets the keys it recorded once another tab resets them", async () => {
    await openSettings();
    await record("Archive", "y{Enter}");
    await expect.element(keyOf("Archive")).toHaveAccessibleDescription("Y");

    localStorage.clear();
    globalThis.dispatchEvent(new StorageEvent("storage"));

    await expect.element(keyOf("Archive")).toHaveAccessibleDescription("E");
  });

  it("leaves the keys as they were on Escape", async () => {
    await openSettings();

    await record("Archive", "y{Escape}");

    await expect.element(keyOf("Archive")).toHaveAccessibleDescription("E");
  });
});
