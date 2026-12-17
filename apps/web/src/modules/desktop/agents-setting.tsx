import * as Cookies from "effect/http/Cookies";
import { useSyncExternalStore } from "react";

import { AGENT_SERVER_COOKIE } from "@courriel/contracts/agents";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { usePreference } from "@courriel/ui/preferences";
import { Switch } from "@courriel/ui/switch";
import { toast } from "@courriel/ui/toast";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

const AGENTS = [
  { add: "claude mcp add --scope user", name: "Claude Code" },
  { add: "codex mcp add", name: "Codex" },
] as const;

const copy = async (command: string) => {
  try {
    await navigator.clipboard.writeText(command);
    toast.success(m.agents_copied());
  } catch {
    toast.error(m.agents_copy_failed());
  }
};

const serverNow = () =>
  Cookies.parseHeader(document.cookie)[AGENT_SERVER_COOKIE] ?? null;

const subscribe = (onChange: () => void) => {
  cookieStore.addEventListener("change", onChange);

  return () => {
    cookieStore.removeEventListener("change", onChange);
  };
};

const AgentCommand = ({
  agent,
  command,
}: {
  readonly agent: string;
  readonly command: string;
}) => {
  const descriptionId = `agent-${agent.replaceAll(" ", "-")}`;

  return (
    <SettingsRow
      description={m.agents_command_description()}
      descriptionId={descriptionId}
      label={m.agents_command({ agent })}
    >
      <code className="bg-muted w-full rounded-lg p-3 font-mono text-xs break-all select-text">
        {command}
      </code>
      <Button
        aria-label={m.agents_copy_of({ agent })}
        onClick={() => {
          void copy(command);
        }}
        size="sm"
        variant="outline"
      >
        {m.agents_copy()}
      </Button>
    </SettingsRow>
  );
};

/** For the desktop app only, which says how to add Courriel to an agent in a cookie: the page gets no Node to find its paths. */
export const AgentsSetting = () => {
  const { agents } = usePreferences();
  const { value } = usePreference(agents);

  const server = useSyncExternalStore(subscribe, serverNow, () => null);

  return (
    <>
      <SettingsRow
        description={m.agents_description()}
        label={m.agents_label()}
      >
        <Switch
          checked={value === "on"}
          onCheckedChange={(isOn) => {
            agents.set(isOn ? "on" : "off");
          }}
        />
      </SettingsRow>
      {value === "on" && server !== null
        ? AGENTS.map(({ add, name }) => (
            <AgentCommand
              agent={name}
              command={`${add} ${server}`}
              key={name}
            />
          ))
        : null}
    </>
  );
};
