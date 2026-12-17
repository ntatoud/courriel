import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { Option, Schema } from "effect";
import { app, BrowserWindow, session } from "electron";

import {
  AGENT_CHANGE_EVENT,
  AGENT_QUESTION_EVENT,
  AGENT_SERVER_COOKIE,
  AgentAnswer,
} from "@courriel/contracts/agents";
import type { AgentChange, AgentQuestion } from "@courriel/contracts/agents";

import type { AskUser } from "#/agents/approval.ts";
import { agentGate } from "#/agents/gate.ts";
import { serverCommand } from "#/agents/server-command.ts";
import { agentSocket } from "#/agents/socket.ts";

const SCRIPT = path.join(import.meta.dirname, "mcp.js");

const tellPage = (change: typeof AgentChange.Type) => {
  const detail = JSON.stringify(change);

  for (const { webContents } of BrowserWindow.getAllWindows()) {
    void webContents.executeJavaScript(
      `dispatchEvent(new CustomEvent("${AGENT_CHANGE_EVENT}", { detail: ${detail} })); null`
    );
  }
};

const decodeAnswer = Schema.decodeUnknownOption(AgentAnswer);

// WARNING: only the app's own page may answer for the signatures, whatever else a window shows.
const pageOf = (origin: string) =>
  BrowserWindow.getAllWindows()
    .map(({ webContents }) => webContents)
    .find((page) => URL.parse(page.getURL())?.origin === origin);

const askPage = async (origin: string, question: typeof AgentQuestion.Type) => {
  const answer: unknown = await pageOf(origin)?.executeJavaScript(
    `new Promise((reply) => {
      const asked = new CustomEvent("${AGENT_QUESTION_EVENT}", {
        cancelable: true,
        detail: { question: ${JSON.stringify(question)}, reply },
      });
      if (dispatchEvent(asked)) reply(null);
    })`
  );

  return Option.getOrNull(decodeAnswer(answer));
};

// WARNING: an AppImage is mounted elsewhere at each start: only a copy of the script keeps a path an agent can hold.
const launchFrom = async (directory: string) => {
  const { APPIMAGE } = process.env;

  if (!app.isPackaged || APPIMAGE === undefined) {
    return { binary: process.execPath, script: SCRIPT };
  }

  const script = path.join(directory, "mcp.mjs");
  await mkdir(directory, { recursive: true });
  await writeFile(script, await readFile(SCRIPT));

  return { binary: APPIMAGE, script };
};

/**
 * Lets agents in or keeps them out. Letting them in first gives the page of `origin` the command that adds the MCP
 * server to an agent, in a cookie as the page gets no Node.
 */
export const agentsDoor = ({
  answer,
  ask,
  origin,
}: {
  readonly answer: (request: Request) => Promise<Response>;
  readonly ask: AskUser;
  readonly origin: string;
}) => {
  const directory = path.join(app.getPath("userData"), "agent");

  const giveCommand = async () => {
    await session.defaultSession.cookies.set({
      name: AGENT_SERVER_COOKIE,
      url: origin,
      value: encodeURIComponent(
        serverCommand({
          ...(await launchFrom(directory)),
          directory,
          name: app.isPackaged ? "courriel" : "courriel-dev",
        })
      ),
    });
  };

  return agentSocket(
    directory,
    agentGate({
      answer,
      ask,
      askPage: async (question) => await askPage(origin, question),
      onChange: tellPage,
      origin,
    }),
    giveCommand
  );
};
