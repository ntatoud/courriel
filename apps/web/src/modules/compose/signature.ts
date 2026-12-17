import { imagesOf, textOf } from "#/modules/compose/message-html.ts";

const PLAIN_KEY = "signature";

const plainKeyOf = (account: string) => `${PLAIN_KEY}:${account}`;

const keyOf = (account: string) => `rich-signature:${account}`;

const EMPTY_LINE = "<p></p>";

const HARD_SPACE = "\u00A0";

const paragraphOf = (line: string) => {
  const paragraph = document.createElement("p");
  paragraph.textContent = line.replaceAll(/^ | (?= )/gu, HARD_SPACE);

  return paragraph.outerHTML;
};

const plainSignature = (account: string) => {
  const text = localStorage.getItem(plainKeyOf(account))?.trimEnd() ?? "";

  return text === "" ? "" : text.split("\n").map(paragraphOf).join("");
};

/** What the User signs with in an account, HTML this device keeps with its images. */
export const keptSignature = (account: string) =>
  localStorage.getItem(keyOf(account)) ?? plainSignature(account);

/** Gives `account` the signature of before each had its own. */
export const adoptSignature = (account: string) => {
  const lone = localStorage.getItem(PLAIN_KEY);

  if (lone !== null && keptSignature(account) === "") {
    localStorage.setItem(plainKeyOf(account), lone);
  }

  localStorage.removeItem(PLAIN_KEY);
};

const unkept = new Map<string, string>();

/** The signature to write on: the last one this device had no room for, until the page goes away, or the one it keeps. */
export const openSignature = (account: string) => ({
  html: unkept.get(account) ?? keptSignature(account),
  isKept: !unkept.has(account),
});

export const forgetSignature = (account: string) => {
  unkept.delete(account);
  localStorage.removeItem(keyOf(account));
  localStorage.removeItem(plainKeyOf(account));
};

const gistOf = (html: string) => [textOf(html), ...imagesOf(html)].join("\n");

const isNothing = (html: string) =>
  textOf(html) === "" && imagesOf(html).length === 0;

/** Keeps the signature of an account, and tells whether there was room for it: without, the one it has stays. */
export const keepSignature = (account: string, html: string) => {
  if (isNothing(html)) {
    forgetSignature(account);

    return true;
  }

  try {
    localStorage.setItem(keyOf(account), html);
  } catch {
    unkept.set(account, html);

    return false;
  }

  unkept.delete(account);
  localStorage.removeItem(plainKeyOf(account));

  return true;
};

/** The words a new message starts with: the signature, under two empty lines to write on. */
export const signedHtml = (account: string) => {
  const signature = keptSignature(account);

  return signature === "" ? "" : `${EMPTY_LINE}${EMPTY_LINE}${signature}`;
};

export const isUnwritten = (html: string, account: string) =>
  isNothing(html) || gistOf(html) === gistOf(keptSignature(account));
