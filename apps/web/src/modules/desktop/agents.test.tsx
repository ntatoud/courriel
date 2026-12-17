import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import {
  AGENT_CHANGE_EVENT,
  AGENT_SERVER_COOKIE,
} from "@courriel/contracts/agents";
import type { AgentChange } from "@courriel/contracts/agents";

import {
  CONVERSATIONS,
  MAILBOX,
  me,
  renderMail,
  stubMail,
} from "#/lib/test-mail.tsx";
import { renderRoutes } from "#/lib/test-utils.tsx";
import { AgentWatch } from "#/modules/desktop/agent-watch.tsx";
import { AgentsSetting } from "#/modules/desktop/agents-setting.tsx";
import { setLabelColor } from "#/modules/mail/label-colors.ts";

const SOON_MS = 3000;

const agentChanged = (detail: typeof AgentChange.Type) => {
  globalThis.dispatchEvent(new CustomEvent(AGENT_CHANGE_EVENT, { detail }));
};

describe(AgentsSetting, () => {
  it("lets agents in and gives the command to add Courriel to one, until set off", async () => {
    await cookieStore.set(
      AGENT_SERVER_COOKIE,
      encodeURIComponent("courriel -- '/opt/My App'")
    );
    await renderRoutes({ "/": AgentsSetting });

    const command = page.getByText(
      "claude mcp add --scope user courriel -- '/opt/My App'",
      { exact: true }
    );

    const toggle = page.getByRole("switch", {
      name: "Agents on this computer",
    });

    await expect.element(toggle).not.toBeChecked();
    await expect.element(command).not.toBeInTheDocument();

    await toggle.click();
    await expect.element(command).toBeVisible();
    expect(document.cookie).toContain("agents=on");

    await toggle.click();
    await expect.element(command).not.toBeInTheDocument();
    expect(document.cookie).not.toContain("agents=on");
  });
});

describe(AgentWatch, () => {
  it("shows what an agent did to the mail on screen, and moves the color of the label it renamed", async () => {
    await stubMail();
    await renderMail();
    setLabelColor(me.address, "Work", "red");
    const invoice = page.getByRole("link", { name: /Invoice/u });
    await expect.element(invoice).toBeVisible();

    await fetch(`${CONVERSATIONS}/changes`, {
      body: JSON.stringify({
        action: { _tag: "Trash" },
        folder: "inbox",
        ids: ["1"],
      }),
      method: "POST",
    });
    agentChanged({ account: me.address, label: null });
    await expect.element(invoice, { timeout: SOON_MS }).not.toBeInTheDocument();

    agentChanged({ account: me.address, label: { from: "Work", to: "Job" } });
    expect(localStorage.getItem("label-colors")).toContain('"label":"Job"');
  });

  it.each([
    ["the label on screen renamed", "Work", "Job", "label:Job"],
    ["one under the label renamed", "Work/Ada", "Job", "label:Job/Ada"],
    ["the label on screen deleted", "Work", null, "inbox"],
    ["another label deleted", "Workshop", null, "label:Workshop"],
  ])(
    "keeps a folder that exists on screen: %s",
    async (_what, shown, to, folder) => {
      await stubMail();

      const router = await renderMail(
        `${MAILBOX}/${encodeURIComponent(`label:${shown}`)}/1`
      );

      agentChanged({
        account: "other@example.com",
        label: { from: shown, to },
      });
      agentChanged({ account: me.address, label: { from: "Work", to } });

      await expect
        .poll(() => decodeURIComponent(router.state.location.pathname))
        .toBe(`${MAILBOX}/${folder}/1`);
    }
  );
});
