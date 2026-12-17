import type { LogIn, MailStore } from "#/test/gmail/store.ts";
import { startTcpServer } from "#/test/gmail/tcp-server.ts";

const CRLF = "\r\n";
const END_OF_DATA = `${CRLF}.${CRLF}`;

const conversation = (logIn: LogIn) => {
  let store: MailStore | null = null;

  const accept = (data: string) => {
    store?.add({
      date: new Date().toISOString(),
      flags: [String.raw`\Seen`],
      labels: [String.raw`\Sent`],
      source: data.replaceAll(/^\.\./gmu, "."),
    });

    return "250 sent";
  };

  const answer = (line: string) => {
    const [command = "", ...args] = line.split(" ");

    switch (command.toUpperCase()) {
      case "EHLO": {
        return `250-ready${CRLF}250 AUTH PLAIN`;
      }

      case "AUTH": {
        const [, user = "", password = ""] = Buffer.from(
          args[1] ?? "",
          "base64"
        )
          .toString()
          .split("\0");

        const opened = logIn(user, password);

        if (opened.refusal !== undefined) {
          return opened.refusal;
        }

        ({ store } = opened);

        return store === null
          ? "535 5.7.8 Username and Password not accepted"
          : "235 welcome";
      }

      case "RCPT": {
        return line.includes("@nowhere.invalid")
          ? "553 5.1.3 The recipient address is not a valid address"
          : "250 known";
      }

      case "DATA": {
        return "354 go ahead";
      }

      default: {
        return "250 done";
      }
    }
  };

  let pending = "";
  let isData = false;

  return (chunk: string, send: (line: string) => void) => {
    pending += chunk;

    const ending = isData ? END_OF_DATA : CRLF;
    const end = pending.indexOf(ending);

    if (end === -1) {
      return;
    }

    const read = pending.slice(0, end);
    pending = pending.slice(end + ending.length);
    const said = isData ? accept(read) : answer(read);
    isData = said.startsWith("354");
    send(said);
  };
};

export const startSmtpServer = async (logIn: LogIn, port = 0) => {
  const { host, stop } = await startTcpServer(port, (socket) => {
    const send = (line: string) => {
      socket.write(`${line}${CRLF}`);
    };

    const read = conversation(logIn);

    socket.on("data", (chunk) => {
      read(chunk.toString(), send);
    });
    send("220 ready");
  });

  return { stop, url: `smtp://${host}` };
};
