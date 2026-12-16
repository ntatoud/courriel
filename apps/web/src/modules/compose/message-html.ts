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

/** What the User wrote, as every client shows it: a paragraph has no margin, and an empty one keeps its line. */
export const sentHtml = (own: string, quote: string) => {
  const page = parse(own);

  for (const paragraph of page.querySelectorAll("p")) {
    paragraph.style.margin = "0";

    if (paragraph.childNodes.length === 0) {
      paragraph.append(page.createElement("br"));
    }
  }

  return `<div dir="auto">${page.body.innerHTML}</div>${quote === "" ? "" : `<br>${quote}`}`;
};

/** The same message without its looks, for a client that shows none. */
export const textOf = (html: string) => {
  const page = parse(html);

  for (const element of page.querySelectorAll("style, script")) {
    element.remove();
  }

  for (const line of page.querySelectorAll("br")) {
    line.replaceWith("\n");
  }

  for (const block of page.querySelectorAll(BLOCKS)) {
    block.append("\n");
  }

  return (page.body.textContent ?? "").replaceAll(/\n{3,}/gu, "\n\n").trim();
};
