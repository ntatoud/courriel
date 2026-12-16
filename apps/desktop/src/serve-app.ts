import { readFile } from "node:fs/promises";
import path from "node:path";

import { Option } from "effect";
import * as Mime from "effect/http/Mime";

const HTTP_BAD_REQUEST = 400;

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/** The build of `apps/web`: what its server entry exports. */
export interface WebServer {
  readonly fetch: (request: Request) => Promise<Response>;
}

const fileIn = async (directory: string, pathname: string) => {
  const file = path.join(directory, pathname);

  if (!file.startsWith(directory + path.sep)) {
    return null;
  }

  try {
    return new Response(await readFile(file), {
      headers: {
        "content-type": Option.getOrElse(
          Mime.getType(file),
          () => "application/octet-stream"
        ),
      },
    });
  } catch {
    return null;
  }
};

const pathnameOf = (request: Request) => {
  try {
    return decodeURIComponent(new URL(request.url).pathname);
  } catch {
    return null;
  }
};

/**
 * Answers the window's requests in process: a file of the client build, or
 * else the web server, which renders the shell and serves `/api`. Chromium
 * leaves the cookies and languages to the caller, the answer's cookies included.
 */
export const serveApp =
  ({
    clientDirectory,
    cookies,
    languages,
    loadServer,
    storeCookies,
  }: {
    readonly clientDirectory: string;
    readonly cookies: () => Promise<string>;
    readonly languages: () => readonly string[];
    readonly loadServer: () => Promise<WebServer>;
    readonly storeCookies: (headers: readonly string[]) => Promise<void>;
  }) =>
  async (request: Request) => {
    const pathname = pathnameOf(request);

    if (pathname === null) {
      return new Response(null, { status: HTTP_BAD_REQUEST });
    }

    const file =
      request.method === "GET" ? await fileIn(clientDirectory, pathname) : null;

    if (file !== null) {
      return file;
    }

    const headers = new Headers(request.headers);
    headers.set("accept-language", languages().join(","));
    headers.set("cookie", await cookies());

    const server = await loadServer();
    const response = await server.fetch(new Request(request, { headers }));
    const setCookies = response.headers.getSetCookie();

    if (setCookies.length > 0) {
      await storeCookies(setCookies);
    }

    const secured = new Response(response.body, response);
    secured.headers.set("content-security-policy", CONTENT_SECURITY_POLICY);

    return secured;
  };
