import { textOf } from "#/modules/compose/message-html.ts";

const KEY = "signature";

const EMPTY_LINE = "<p></p>";

/** What the User signs with, plain text this device keeps. */
export const keptSignature = () => localStorage.getItem(KEY) ?? "";

export const keepSignature = (text: string) => {
  if (text.trim() === "") {
    localStorage.removeItem(KEY);
  } else {
    localStorage.setItem(KEY, text);
  }
};

const paragraphOf = (line: string) => {
  const paragraph = document.createElement("p");
  paragraph.textContent = line;

  return paragraph.outerHTML;
};

/** The words a new message starts with: the signature, under two empty lines to write on. */
export const signedHtml = () => {
  const signature = keptSignature().trimEnd();

  return signature === ""
    ? ""
    : `${EMPTY_LINE}${EMPTY_LINE}${signature.split("\n").map(paragraphOf).join("")}`;
};

export const isUnwritten = (html: string) => {
  const text = textOf(html);

  return text === "" || text === keptSignature().trim();
};
