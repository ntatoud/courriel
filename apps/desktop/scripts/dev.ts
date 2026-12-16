import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { devElectron } from "./dev-electron.ts";

const WEB = fileURLToPath(new URL("../../web", import.meta.url));
const DESKTOP = fileURLToPath(new URL("..", import.meta.url));
const POLL_MS = 200;

const freePort = async () => {
  const server = createServer().listen(0, "localhost");
  await once(server, "listening");
  const address = server.address();
  server.close();

  if (!(address instanceof Object)) {
    throw new TypeError("No free port");
  }

  return address.port;
};

const children: ChildProcess[] = [];

const isRunning = ({ exitCode, signalCode }: ChildProcess) =>
  exitCode === null && signalCode === null;

const stop = () => {
  for (const child of children.filter(isRunning)) {
    if (child.pid !== undefined) {
      process.kill(-child.pid, "SIGTERM");
    }
  }
};

const run = (cwd: string, args: readonly string[], env = process.env) => {
  // WARNING: `detached` gives each child a process group: killing `vp` alone leaves Vite and Electron running.
  const child = spawn("vp", args, {
    cwd,
    detached: true,
    env,
    stdio: ["ignore", "inherit", "inherit"],
  });

  child.once("exit", (code) => {
    process.exitCode ??= code ?? 0;
    stop();
  });
  children.push(child);

  return child;
};

for (const signal of ["SIGHUP", "SIGINT", "SIGTERM"] as const) {
  process.once(signal, stop);
}

const answers = async (url: string) => {
  try {
    const response = await fetch(url);

    return response.ok;
  } catch {
    return false;
  }
};

const waitFor = async (url: string, server: ChildProcess) => {
  if (isRunning(server) && !(await answers(url))) {
    await sleep(POLL_MS);
    await waitFor(url, server);
  }
};

const electron = devElectron();
const url = `http://localhost:${await freePort()}`;
const web = run(WEB, ["dev", "--port", new URL(url).port]);

await waitFor(url, web);

if (isRunning(web)) {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    COURRIEL_DEV_ELECTRON: electron,
    COURRIEL_DEV_SERVER_URL: url,
  };

  // WARNING: set, it makes Electron run as plain Node, as in a terminal an Electron app opened.
  delete env.ELECTRON_RUN_AS_NODE;

  run(DESKTOP, ["pack", "--watch"], env);
}
