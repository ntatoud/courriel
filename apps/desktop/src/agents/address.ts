import { createHash } from "node:crypto";
import path from "node:path";

const HASH_LENGTH = 16;

const SOCKET = "agent.sock";

const pipe = (directory: string) => {
  const hash = createHash("sha256").update(directory).digest("hex");

  return String.raw`\\.\pipe\courriel-${hash.slice(0, HASH_LENGTH)}`;
};

/** Where the app listens to agents: a socket in `directory`, or a named pipe on Windows. */
export const agentAddress = (directory: string) => {
  if (process.platform === "win32") {
    return pipe(directory);
  }

  const absolute = path.join(directory, SOCKET);
  const relative = path.relative(process.cwd(), absolute);

  // WARNING: the system refuses the path of a socket over 104 bytes, which a profile deep in a worktree exceeds.
  return relative.length < absolute.length ? relative : absolute;
};
