import { adaptColors } from "#/modules/mail/message-colors.ts";
import type { MessageLook } from "#/modules/mail/message-colors.ts";

const policyOf = (sources: string) =>
  `default-src 'none'; img-src ${sources}; style-src 'unsafe-inline'; font-src ${sources}`;

const REMOTE =
  /<(?:img|source|video|input)\b[^>]*https:|\bbackground\s*=\s*["']?https:|url\(\s*["']?https:/iu;

export const loadsRemote = (html: string) => REMOTE.test(html);

const STYLE = `:root{font:14px/1.5 system-ui,sans-serif;overflow:auto hidden}body{margin:0;padding:12px;overflow-wrap:anywhere}body>:first-child{margin-top:0}img{max-width:100%;height:auto}summary{display:inline-block;margin:8px 0;padding:0 8px;border-radius:4px;background:light-dark(#eee,#333);color:light-dark(#555,#bbb);cursor:pointer;list-style:none;line-height:16px;user-select:none}summary::-webkit-details-marker{display:none}`;

const QUOTES = [
  ".gmail_quote",
  "blockquote[type=cite]",
  ".yahoo_quoted",
  "#divRplyFwdMsg",
].join(",");

const isEmpty = ({ body }: Document) =>
  (body.textContent ?? "").trim() === "" && body.querySelector("img") === null;

const foldQuote = (page: Document, label: string) => {
  const quote = page.querySelector(QUOTES);

  if (quote === null) {
    return;
  }

  const details = page.createElement("details");
  const summary = page.createElement("summary");
  summary.textContent = "•••";
  summary.title = label;
  quote.replaceWith(details);

  if (isEmpty(page)) {
    details.replaceWith(quote);

    return;
  }

  details.append(summary, quote);
};

/** The page the frame of a message shows: nothing of it runs, and it loads only images and fonts, from the web when `isRemote`. Its colors follow `look`. */
export const documentOf = (
  html: string,
  quoteLabel: string,
  isRemote: boolean,
  look: MessageLook
) => {
  const page = new DOMParser().parseFromString(html, "text/html");
  foldQuote(page, quoteLabel);

  for (const script of page.querySelectorAll("script, base, meta")) {
    script.remove();
  }

  const colors = adaptColors(page, look);

  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policyOf(isRemote ? "data: https:" : "data:")}"><meta name="referrer" content="no-referrer"><base target="_blank"><style>${STYLE}${colors}</style>${page.documentElement.outerHTML}`;
};
