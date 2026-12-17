import { isShown } from "#/modules/compose/mail-image.ts";

const TAGS = new Set(
  "a abbr b big blockquote br caption center code col colgroup del div em font h1 h2 h3 h4 h5 h6 hr i img ins li ol p pre s small span strike strong sub sup table tbody td tfoot th thead tr u ul".split(
    " "
  )
);

const DROPPED =
  "audio, base, button, canvas, embed, head, iframe, link, math, meta, noscript, object, script, select, style, svg, template, textarea, title, video";

const ATTRIBUTES = new Set(
  "align alt bgcolor border cellpadding cellspacing color colspan dir face height href lang nowrap rowspan size src start style title valign width".split(
    " "
  )
);

const LINK = /^\s*(?:https?:\/\/|mailto:|tel:)/iu;

// WARNING: without `position`, `float`, `direction` or `opacity`, the words show as the User reads them when they approve those of an agent.
const PROPERTIES =
  /^(?:background-color|border(?!-image).*|box-sizing|color|display|font.*|(?:max-|min-)?(?:height|width)|letter-spacing|line-height|list-style-(?:position|type)|margin.*|overflow-wrap|padding.*|table-layout|text-(?!indent).*|vertical-align|white-space.*|word-.*)$/u;

const FUNCTION = /(?<![\w-])(?!(?:rgb|hsl)a?\()[\w-]+\(/iu;

const isSafeStyle = (name: string, value: string) => {
  if (value === "initial") {
    return true;
  }

  const isHidden = name === "display" && value === "none";
  const isOver = name.startsWith("margin") && value.startsWith("-");

  return (
    PROPERTIES.test(name) &&
    value !== "" &&
    !FUNCTION.test(value) &&
    !isHidden &&
    !isOver
  );
};

const cleanStyle = ({ style }: HTMLElement) => {
  // WARNING: the style, as the attributes, is a live list: one removed would skip the next.
  const names = [...style];

  for (const name of names) {
    if (!isSafeStyle(name, style.getPropertyValue(name))) {
      style.removeProperty(name);
    }
  }

  return style.cssText;
};

const cleanAttributes = (element: HTMLElement) => {
  const attributes = [...element.attributes];

  for (const { name, value } of attributes) {
    const isKept = name === "href" ? LINK.test(value) : ATTRIBUTES.has(name);

    if (!isKept) {
      element.removeAttribute(name);
    }
  }

  if (element.hasAttribute("style")) {
    const style = cleanStyle(element);

    if (style === "") {
      element.removeAttribute("style");
    } else {
      element.setAttribute("style", style);
    }
  }
};

const commentsOf = (page: Document) => {
  const comments = page.createNodeIterator(page, NodeFilter.SHOW_COMMENT);
  const found: Comment[] = [];

  for (
    let comment = comments.nextNode();
    comment !== null;
    comment = comments.nextNode()
  ) {
    if (comment instanceof Comment) {
      found.push(comment);
    }
  }

  return found;
};

const isImageShown = (element: HTMLElement) =>
  element.tagName !== "IMG" || isShown(element.getAttribute("src") ?? "");

/** `html` with only what a signature needs: its words, links, images, tables and looks. Nothing of it runs, covers the app around it or hides. */
export const safeHtml = (html: string) => {
  const page = new DOMParser().parseFromString(html, "text/html");

  for (const element of [
    ...commentsOf(page),
    ...page.querySelectorAll(DROPPED),
  ]) {
    element.remove();
  }

  for (const element of page.body.querySelectorAll<HTMLElement>("*")) {
    if (!isImageShown(element)) {
      element.remove();
    } else if (TAGS.has(element.localName)) {
      cleanAttributes(element);
    } else {
      element.replaceWith(...element.childNodes);
    }
  }

  return page.body.innerHTML.trim();
};
