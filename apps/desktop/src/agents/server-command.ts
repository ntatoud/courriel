const quote = (word: string) =>
  process.platform === "win32"
    ? `"${word}"`
    : `'${word.replaceAll("'", String.raw`'\''`)}'`;

/**
 * What follows `mcp add` in the command that gives an agent the MCP server, the same for Claude Code and Codex: the
 * app's own binary runs `script` as plain Node, so that it opens no window and needs no Node on the machine.
 */
export const serverCommand = ({
  binary,
  directory,
  name,
  script,
}: {
  readonly binary: string;
  readonly directory: string;
  readonly name: string;
  readonly script: string;
}) =>
  `${name} --env ELECTRON_RUN_AS_NODE=1 -- ${[binary, script, directory].map(quote).join(" ")}`;
