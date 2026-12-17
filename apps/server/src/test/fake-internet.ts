import { createSocket } from "node:dgram";
import { once } from "node:events";
import { isIPv4 } from "node:net";

import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll } from "vite-plus/test";

const PUBLIC = "93.184.216.34";

const TYPES = { A: 1, AAAA: 28, TXT: 16 } as const;

const HEADER_BYTES = 12;
const TYPE_AND_CLASS_BYTES = 4;
const ANSWERED = 0x81_80;
const NO_SUCH_NAME = 0x81_83;
const POINTER_TO_QUESTION = 0xc0_0c;
const INTERNET = 1;
const HEXADECIMAL = 16;

const uint16 = (...values: readonly number[]) => {
  const bytes = Buffer.alloc(values.length * Uint16Array.BYTES_PER_ELEMENT);

  for (const [index, value] of values.entries()) {
    bytes.writeUInt16BE(value, index * Uint16Array.BYTES_PER_ELEMENT);
  }

  return bytes;
};

const questionIn = (query: Buffer) => {
  const labels: string[] = [];
  let at = HEADER_BYTES;
  let length = query.readUInt8(at);

  while (length > 0) {
    labels.push(query.toString("latin1", at + 1, at + 1 + length));
    at += length + 1;
    length = query.readUInt8(at);
  }

  const end = at + 1 + TYPE_AND_CLASS_BYTES;

  return {
    name: labels.join(".").toLowerCase(),
    question: query.subarray(HEADER_BYTES, end),
    type: query.readUInt16BE(at + 1),
  };
};

const groupsOf = (part: string) =>
  part === ""
    ? []
    : part.split(":").map((group) => Number.parseInt(group, HEXADECIMAL));

const IPV6_GROUPS = 8;

const bytesOfAddress = (address: string) => {
  if (isIPv4(address)) {
    return Buffer.from(address.split(".").map(Number));
  }

  const [start = "", end = ""] = address.split("::");
  const [first, last] = [groupsOf(start), groupsOf(end)];
  const zeros = IPV6_GROUPS - first.length - last.length;

  return uint16(...first, ...Array.from({ length: zeros }, () => 0), ...last);
};

const answerTo = (query: Buffer, data: Buffer | null) => {
  const { question, type } = questionIn(query);
  const count = data === null ? 0 : 1;

  return Buffer.concat([
    query.subarray(0, Uint16Array.BYTES_PER_ELEMENT),
    uint16(count === 0 ? NO_SUCH_NAME : ANSWERED, 1, count, 0, 0),
    question,
    ...(data === null
      ? []
      : [uint16(POINTER_TO_QUESTION, type, INTERNET, 0, 0, data.length), data]),
  ]);
};

/**
 * The web and its DNS on this machine, stopped after the file's tests. `pages` is what `host/path` answers, `records`
 * the TXT records by name, `addresses` where a host leads when not to a public address; `asked` gathers the records and
 * the pages asked since its last call, and `posted` what was posted to them, whole.
 */
export const fakeInternet = async () => {
  const addresses = new Map<string, string>();
  const asked: string[] = [];
  const pages = new Map<string, () => Response | Promise<Response>>();

  const posted: {
    readonly body: string;
    readonly headers: Readonly<Record<string, string>>;
    readonly url: string;
  }[] = [];

  const records = new Map<string, string>();

  const recordFor = (name: string, type: number) => {
    if (type === TYPES.TXT) {
      asked.push(name);
      const text = records.get(name);

      return text === undefined
        ? null
        : Buffer.concat([Buffer.from([text.length]), Buffer.from(text)]);
    }

    const address = addresses.get(name) ?? PUBLIC;

    return type === (isIPv4(address) ? TYPES.A : TYPES.AAAA)
      ? bytesOfAddress(address)
      : null;
  };

  const dns = createSocket("udp4");

  dns.on("message", (query, { address, port }) => {
    const { name, type } = questionIn(query);
    dns.send(answerTo(query, recordFor(name, type)), port, address);
  });
  dns.bind(0, "127.0.0.1");
  await once(dns, "listening");

  const answerPage = async (url: string) => {
    const { host, pathname } = new URL(url);
    asked.push(`${host}${pathname}`);

    return (
      (await pages.get(`${host}${pathname}`)?.()) ??
      new HttpResponse(null, { status: 404 })
    );
  };

  const web = setupServer(
    http.get(/^https?:/u, async ({ request }) => await answerPage(request.url)),
    http.post(/^https?:/u, async ({ request }) => {
      posted.push({
        body: await request.text(),
        headers: Object.fromEntries(request.headers),
        url: request.url,
      });

      return await answerPage(request.url);
    })
  );

  web.listen({ onUnhandledFrame: "error" });

  afterAll(() => {
    dns.close();
    web.close();
  });

  return {
    addresses,
    asked: () => asked.splice(0),
    env: { COURRIEL_DNS_SERVER: `127.0.0.1:${dns.address().port}` },
    pages,
    posted: () => posted.splice(0),
    records,
  };
};
