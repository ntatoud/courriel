import { textOf } from "#/modules/compose/message-html.ts";

const LONE_KEY = "signature";

const keyOf = (account: string) => `${LONE_KEY}:${account}`;

const EMPTY_LINE = "<p></p>";

/** What the User signs with in an account, plain text this device keeps. */
export const keptSignature = (account: string) =>
  localStorage.getItem(keyOf(account)) ?? "";

/** Gives `account` the signature of before each had its own. */
export const adoptSignature = (account: string) => {
  const lone = localStorage.getItem(LONE_KEY);

  if (lone !== null && keptSignature(account) === "") {
    keepSignature(account, lone);
  }

  localStorage.removeItem(LONE_KEY);
};

export const keepSignature = (account: string, text: string) => {
  if (text.trim() === "") {
    localStorage.removeItem(keyOf(account));
  } else {
    localStorage.setItem(keyOf(account), text);
  }
};

const paragraphOf = (line: string) => {
  const paragraph = document.createElement("p");
  paragraph.textContent = line;

  return paragraph.outerHTML;
};

/** The words a new message starts with: the signature, under two empty lines to write on. */
export const signedHtml = (account: string) => {
  const signature = keptSignature(account).trimEnd();

  return signature === ""
    ? ""
    : `${EMPTY_LINE}${EMPTY_LINE}${signature.split("\n").map(paragraphOf).join("")}`;
};

export const isUnwritten = (html: string, account: string) => {
  const text = textOf(html);

  return text === "" || text === keptSignature(account).trim();
};
