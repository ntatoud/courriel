const GMAIL_QUOTE = ".gmail_quote";

const QUOTE_STYLE =
  "margin:0 0 0 .8ex;border-left:1px solid #ccc;padding-left:1ex";

const NOT_SENT = "script, base, meta, link, title";

const BLOCKS = "p, div, li, blockquote, tr, h1, h2, h3, h4, h5, h6, pre";

const parse = (html: string) =>
  new DOMParser().parseFromString(html, "text/html");

const isBreakAlone = ({ childNodes, firstElementChild }: Element) =>
  childNodes.length === 1 && firstElementChild?.tagName === "BR";

interface Body {
  readonly html: string | null;
  readonly text: string | null;
}

const htmlOfText = (text: string) => {
  const block = parse("").createElement("div");
  block.style.whiteSpace = "pre-wrap";
  block.textContent = text;

  return block.outerHTML;
};

/**
 * What a message says after `intro`, as Gmail marks it, so that every client folds it. The scripts of its sender stay
 * out.
 */
export const quoteOf = (
  { html, text }: Body,
  intro: readonly string[],
  { isIndented }: { readonly isIndented: boolean }
) => {
  const page = parse(html ?? htmlOfText(text ?? ""));

  for (const element of page.querySelectorAll(NOT_SENT)) {
    element.remove();
  }

  const quote = page.createElement("div");
  quote.className = "gmail_quote";

  for (const line of intro) {
    const said = page.createElement("div");
    said.textContent = line;
    quote.append(said);
  }

  quote.append(page.createElement("br"));

  const body = page.createElement(isIndented ? "blockquote" : "div");

  if (isIndented) {
    body.style.cssText = QUOTE_STYLE;
  }

  body.append(...page.head.querySelectorAll("style"), ...page.body.childNodes);
  quote.append(body);

  return quote.outerHTML;
};

export const splitQuote = ({ html, text }: Body) => {
  const page = parse(html ?? htmlOfText(text ?? ""));
  const quote = page.querySelector(GMAIL_QUOTE);
  quote?.remove();

  for (const paragraph of page.querySelectorAll("p")) {
    if (isBreakAlone(paragraph)) {
      paragraph.replaceChildren();
    }
  }

  return { own: page.body.innerHTML, quote: quote?.outerHTML ?? "" };
};

const heading = (size: string) =>
  `margin:0;font-size:${size};font-weight:bold;line-height:1.3`;

const STYLES = {
  blockquote:
    "margin:0;border-left:2px solid #ccc;padding-left:12px;color:#666",
  h1: heading("1.5em"),
  h2: heading("1.25em"),
  h3: heading("1.125em"),
  hr: "margin:8px 0;border:0;border-top:1px solid #ccc",
  ol: "margin:0;padding-left:24px",
  p: "margin:0",
  ul: "margin:0;padding-left:24px",
};

// WARNING: the server embeds an image only when `src` is its first attribute, whatever its description says.
const sentImage = (image: HTMLImageElement) => {
  const sent = image.ownerDocument.createElement("img");

  for (const name of ["src", "alt", "title", "width"]) {
    const value = image.getAttribute(name);

    if (value !== null) {
      sent.setAttribute(name, value);
    }
  }

  const width = image.getAttribute("width");
  sent.style.cssText = `${width === null ? "" : `width:${width}px;`}max-width:100%;height:auto;border:0`;

  return sent;
};

/** What the User wrote, as every client shows it: a paragraph has no margin, and an empty one keeps its line. */
export const sentHtml = (own: string, quote: string) => {
  const page = parse(own);

  for (const [name, style] of Object.entries(STYLES)) {
    for (const block of page.querySelectorAll<HTMLElement>(name)) {
      block.style.cssText = style;
    }
  }

  for (const paragraph of page.querySelectorAll("p")) {
    if (paragraph.childNodes.length === 0) {
      paragraph.append(page.createElement("br"));
    }
  }

  for (const image of page.querySelectorAll("img")) {
    image.replaceWith(sentImage(image));
  }

  return `<div dir="auto">${page.body.innerHTML}</div>${quote === "" ? "" : `<br>${quote}`}`;
};

/** The addresses of the images in `html`, in order. */
export const imagesOf = (html: string) =>
  [...parse(html).querySelectorAll("img")].map(
    (image) => image.getAttribute("src") ?? ""
  );

/** `html` with the address of each image changed, or its description in its place when `change` gives none. */
export const withImages = (
  html: string,
  change: (src: string) => string | null
) => {
  const page = parse(html);

  for (const image of page.querySelectorAll("img")) {
    const src = change(image.getAttribute("src") ?? "");

    if (src === null) {
      image.replaceWith(image.alt);
    } else {
      image.setAttribute("src", src);
    }
  }

  return page.body.innerHTML;
};

const SCHEME = /^(?:https?:\/\/|mailto:|tel:)/iu;

const bare = (address: string) =>
  address.trim().replace(SCHEME, "").replace(/\/$/u, "").toLowerCase();

const linkText = (link: Element) => {
  const address = link.getAttribute("href")?.trim() ?? "";
  const said = link.textContent ?? "";

  if (!SCHEME.test(address) || bare(said) === bare(address)) {
    return said;
  }

  const shown = address.replace(/^(?:mailto|tel):/iu, "");

  return said.trim() === "" ? shown : `${said} <${shown}>`;
};

const bulletOf = (item: Element) => {
  const list = item.parentElement;

  return list?.tagName === "OL"
    ? `${(Number(list.getAttribute("start")) || 1) + [...list.children].indexOf(item)}. `
    : "- ";
};

const endsWithBlock = ({ lastElementChild }: Element) =>
  lastElementChild?.matches(`${BLOCKS}, ul, ol`) === true;

/** The same message without its looks, for a client that shows none. */
export const textOf = (html: string) => {
  const page = parse(html);

  for (const element of page.querySelectorAll("style, script")) {
    element.remove();
  }

  for (const image of page.querySelectorAll("img")) {
    image.replaceWith(image.alt);
  }

  for (const link of page.querySelectorAll("a")) {
    link.replaceWith(linkText(link));
  }

  for (const line of page.querySelectorAll("br")) {
    line.replaceWith("\n");
  }

  for (const rule of page.querySelectorAll("hr")) {
    rule.replaceWith("---\n");
  }

  for (const item of page.querySelectorAll("li")) {
    item.prepend(bulletOf(item));
  }

  for (const block of page.querySelectorAll(BLOCKS)) {
    if (block.tagName !== "LI" || !endsWithBlock(block)) {
      block.append("\n");
    }
  }

  return (page.body.textContent ?? "").replaceAll(/\n{3,}/gu, "\n\n").trim();
};
