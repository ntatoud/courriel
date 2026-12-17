import { defaultTreeAdapter, parse } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

import {
  declarationsOf,
  inheritedBy,
  isTransparent,
} from "#/mcp/inline-style.ts";
import type { Inherited } from "#/mcp/inline-style.ts";

const LINE = 1;
const PARAGRAPH = 2;

const PARAGRAPHS = [
  "blockquote",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "listing",
  "p",
  "pre",
];

const LINES = [
  "address",
  "article",
  "aside",
  "body",
  "caption",
  "center",
  "dd",
  "details",
  "dialog",
  "dir",
  "div",
  "dl",
  "dt",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "header",
  "hgroup",
  "hr",
  "legend",
  "li",
  "main",
  "menu",
  "nav",
  "ol",
  "option",
  "search",
  "section",
  "summary",
  "table",
  "tbody",
  "tfoot",
  "thead",
  "tr",
  "ul",
];

const BREAKS: ReadonlyMap<string, number> = new Map([
  ...PARAGRAPHS.map((tag) => [tag, PARAGRAPH] as const),
  ...LINES.map((tag) => [tag, LINE] as const),
]);

const BLOCK = /^(?:block|flex|flow-root|grid|list-item|table|table-row)$/u;

const CELLS = new Set(["td", "th"]);

const PRESERVING = new Set(["listing", "pre", "textarea"]);

const UNREAD = new Set([
  "audio",
  "canvas",
  "datalist",
  "head",
  "iframe",
  "noembed",
  "noframes",
  "script",
  "style",
  "template",
  "title",
  "video",
]);

const VISIBLE = { isInvisible: false, isPreserved: false, isTiny: false };

const INVISIBLE = /[\p{DI}\uFFF9-\uFFFB]/gu;

/** `text` without the characters no reader sees, which may hide words from the User. */
export const visible = (text: string) => text.replaceAll(INVISIBLE, "");

/** The `visible` text, without the spaces that end its lines nor its empty lines in a row. */
export const readable = (text: string) =>
  visible(text)
    .split(/\r\n|\r|\n/u)
    .map((line) => line.trimEnd())
    .join("\n")
    .replaceAll(/\n{3,}/gu, "\n\n")
    .replace(/^\n+/u, "")
    .trimEnd();

const isLeftOut = (
  { attrs, tagName }: DefaultTreeAdapterTypes.Element,
  declarations: ReadonlyMap<string, string>
) => {
  const display = declarations.get("display");

  const has = (name: string) =>
    attrs.some((attribute) => attribute.name === name);

  if (UNREAD.has(tagName) || isTransparent(declarations)) {
    return true;
  }

  return display === undefined
    ? has("hidden") || (tagName === "dialog" && !has("open"))
    : display === "none";
};

const breaksOf = (tag: string, display: string | undefined) => {
  if (display === undefined) {
    return BREAKS.get(tag) ?? 0;
  }

  return BLOCK.test(display) ? (BREAKS.get(tag) ?? LINE) : 0;
};

const PICTURE = "[image]";

const pictureOf = (attrs: DefaultTreeAdapterTypes.Element["attrs"]) => {
  const alt = attrs.find(({ name }) => name === "alt")?.value ?? "";
  const told = visible(alt).trim();

  return told === "" ? "" : `[image: ${told}]`;
};

const textWriter = () => {
  const parts: string[] = [];
  let breaks = 0;
  let isAfterSpace = true;

  const write = (text: string) => {
    if (text === "") {
      return;
    }

    if (breaks > 0 && parts.length > 0) {
      parts.push("\n".repeat(breaks));
    }

    parts.push(text);
    breaks = 0;
    isAfterSpace = /\s$/u.test(text);
  };

  return {
    breakLine: () => {
      breaks += 1;
    },
    separate: (least: number) => {
      breaks = Math.max(breaks, least);
    },
    text: () => parts.join(""),
    write: (text: string, isPreserved: boolean) => {
      if (isPreserved) {
        write(text);

        return;
      }

      const flowed = text.replaceAll(/\s+/gu, " ");

      write(breaks > 0 || isAfterSpace ? flowed.trimStart() : flowed);
    },
  };
};

const writeOwn = (
  { attrs, tagName }: DefaultTreeAdapterTypes.Element,
  display: string | undefined,
  {
    isInvisible,
    pictures,
    writer,
  }: {
    readonly isInvisible: boolean;
    readonly pictures: string[];
    readonly writer: ReturnType<typeof textWriter>;
  }
) => {
  if (tagName === "br") {
    writer.breakLine();
  } else if (CELLS.has(tagName) || display === "table-cell") {
    writer.write(" ", false);
  } else if (tagName === "img" && !isInvisible) {
    const picture = pictureOf(attrs);
    pictures.push(picture);
    writer.write(picture, false);
  }
};

const innerOf = (
  tag: string,
  declarations: ReadonlyMap<string, string>,
  around: Inherited
) =>
  inheritedBy(
    declarations,
    PRESERVING.has(tag) ? { ...around, isPreserved: true } : around
  );

/**
 * The text of the HTML of a message, laid out as a browser does, a picture told by its `alt`. It leaves out what an
 * inline `display`, `visibility`, `opacity` or `font-size`, or an attribute, hides from the User. Any other way to hide
 * a text passes: a style sheet, a color on the same one, a box of no height, a place off the screen.
 */
export const textOfHtml = (html: string) => {
  const writer = textWriter();
  const pictures: string[] = [];
  // WARNING: not a recursion, which a message of tags nested deep enough would overflow.
  const steps: (() => void)[] = [];

  const visitAll = (
    nodes: readonly DefaultTreeAdapterTypes.ChildNode[],
    around: Inherited
  ) => {
    for (const node of nodes.toReversed()) {
      steps.push(() => {
        visit(node, around);
      });
    }
  };

  const enter = (
    element: DefaultTreeAdapterTypes.Element,
    around: Inherited
  ) => {
    const { attrs, childNodes, tagName } = element;

    const declarations = declarationsOf(
      attrs.find(({ name }) => name === "style")?.value ?? ""
    );

    if (isLeftOut(element, declarations)) {
      return;
    }

    const inner = innerOf(tagName, declarations, around);
    const display = declarations.get("display");

    writeOwn(element, display, {
      isInvisible: inner.isInvisible,
      pictures,
      writer,
    });

    const breaks = breaksOf(tagName, display);
    writer.separate(breaks);
    steps.push(() => {
      writer.separate(breaks);
    });
    visitAll(childNodes, inner);
  };

  const visit = (
    node: DefaultTreeAdapterTypes.ChildNode,
    around: Inherited
  ) => {
    if (defaultTreeAdapter.isElementNode(node)) {
      enter(node, around);
    } else if (
      defaultTreeAdapter.isTextNode(node) &&
      !around.isInvisible &&
      !around.isTiny
    ) {
      writer.write(visible(node.value), around.isPreserved);
    }
  };

  visitAll(parse(html, { scriptingEnabled: false }).childNodes, VISIBLE);

  for (let step = steps.pop(); step !== undefined; step = steps.pop()) {
    step();
  }

  const text = readable(writer.text());

  return text === "" && pictures.length > 0 ? PICTURE : text;
};
