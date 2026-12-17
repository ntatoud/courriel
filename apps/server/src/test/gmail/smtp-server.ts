import type { MailStore } from "#/test/gmail/store.ts";
import { startTcpServer } from "#/test/gmail/tcp-server.ts";

const CRLF = "\r\n";
const END_OF_DATA = `${CRLF}.${CRLF}`;

const conversation = (
  store: MailStore,
  logIn: (user: string, password: string) => boolean
) => {
  const accept = (data: string) => {
    store.add({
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

        return logIn(user, password)
          ? "235 welcome"
          : "535 5.7.8 Username and Password not accepted";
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

export const startSmtpServer = async (
  store: MailStore,
  {
    logIn,
    port = 0,
  }: {
    readonly logIn: (user: string, password: string) => boolean;
    readonly port?: number;
  }
) => {
  const { host, stop } = await startTcpServer(port, (socket) => {
    const send = (line: string) => {
      socket.write(`${line}${CRLF}`);
    };

    const read = conversation(store, logIn);

    socket.on("data", (chunk) => {
      read(chunk.toString(), send);
    });
    send("220 ready");
  });

  return { stop, url: `smtp://${host}` };
};
