import { execFileSync } from "node:child_process";

import { beforeAll, describe, expect, it } from "vite-plus/test";

import { serverCommand } from "#/agents/server-command.ts";

const paths = {
  binary: "/Applications/Courriel.app/Contents/MacOS/Courriel",
  directory: "/Users/ada/Library/Application Support/Courriel/agent",
  script: "/Users/ada/Ada's $HOME/mcp.js",
};

let words: readonly string[] = [];

describe(serverCommand, () => {
  beforeAll(() => {
    const command = serverCommand({ ...paths, name: "courriel" });

    words = execFileSync("sh", ["-c", `printf '%s\\n' ${command}`], {
      encoding: "utf-8",
    })
      .trim()
      .split("\n");
  });

  it("keeps the paths whole in a shell, whatever is in them", () => {
    expect(words).toStrictEqual([
      "courriel",
      "--env",
      "ELECTRON_RUN_AS_NODE=1",
      "--",
      paths.binary,
      paths.script,
      paths.directory,
    ]);
  });
});
