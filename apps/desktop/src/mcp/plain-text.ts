import { Parser } from "htmlparser2";

const BLOCKS = new Set([
  "address",
  "article",
  "blockquote",
  "br",
  "dd",
  "div",
  "dt",
  "footer",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "li",
  "ol",
  "p",
  "pre",
  "section",
  "table",
  "tr",
  "ul",
]);

const UNREAD = new Set(["head", "script", "style", "template", "title"]);

const CELLS = new Set(["td", "th"]);

const HIDDEN = /display\s*:\s*none/iu;

const isHidden = (tag: string, attributes: Readonly<Record<string, string>>) =>
  UNREAD.has(tag) ||
  "hidden" in attributes ||
  HIDDEN.test(attributes.style ?? "");

const separatorOf = (tag: string) => {
  if (BLOCKS.has(tag)) {
    return "\n";
  }

  return CELLS.has(tag) ? " " : "";
};

/** The text a reader sees of the HTML of a message: what the sender hides from the User is left out. */
export const textOfHtml = (html: string) => {
  const parts: string[] = [];
  let hiddenDepth = 0;

  const parser = new Parser({
    onclosetag: (tag) => {
      if (hiddenDepth > 0) {
        hiddenDepth -= 1;
      } else {
        parts.push(separatorOf(tag));
      }
    },
    onopentag: (tag, attributes) => {
      if (hiddenDepth > 0 || isHidden(tag, attributes)) {
        hiddenDepth += 1;
      } else {
        parts.push(separatorOf(tag));
      }
    },
    ontext: (text) => {
      if (hiddenDepth === 0) {
        parts.push(text.replaceAll(/\s+/gu, " "));
      }
    },
  });

  parser.end(html);

  return parts.join("");
};

/** `text` without the characters no reader sees, which may hide words from the User, nor its empty lines in a row. */
export const readable = (text: string) =>
  text
    .replaceAll(/\p{Cf}/gu, "")
    .replaceAll("\r\n", "\n")
    .replaceAll(/[^\S\n]+/gu, " ")
    .replaceAll(/ ?\n ?/gu, "\n")
    .replaceAll(/\n{3,}/gu, "\n\n")
    .trim();
