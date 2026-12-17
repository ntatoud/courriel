import { MarkdownManager } from "@tiptap/markdown";
import { Extension } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import { Array as Arr, Order } from "effect";
import { constUndefined } from "effect/Function";
import { Tokenizer } from "marked";

import { signatureExtensions } from "#/modules/compose/editor-extensions.ts";
import { isKept, writtenImage } from "#/modules/compose/mail-image.ts";

interface ReadLink {
  readonly type?: string;
  readonly href?: string;
  readonly title?: string | null;
}

type Marks = NonNullable<JSONContent["marks"]>;

const tokenizer = Object.assign(new Tokenizer(), {
  code: constUndefined,
  codespan: constUndefined,
  def: constUndefined,
  fences: constUndefined,
  html: constUndefined,
  link(this: Tokenizer, source: string) {
    return source.startsWith("!")
      ? undefined
      : Tokenizer.prototype.link.call(this, source);
  },
  reflink: constUndefined,
  table: constUndefined,
  tag: constUndefined,
  url: constUndefined,
});

// WARNING: the link of Tiptap drops the images inside it.
const LinkReader = Extension.create({
  markdownTokenName: "link",
  name: "linkReader",
  parseMarkdown: (token, { parseInline }) => {
    const { href = "", title = null }: ReadLink = token;

    return parseInline(token.tokens ?? []).map((node) => ({
      ...node,
      marks: [...(node.marks ?? []), { attrs: { href, title }, type: "link" }],
    }));
  },
  priority: 2000,
});

// WARNING: Tiptap leaves unread the second paragraph of an item in a list inside another.
const ItemTextReader = Extension.create({
  markdownTokenName: "text",
  name: "itemTextReader",
  parseMarkdown: ({ tokens }, { createNode, parseInline }) =>
    tokens === undefined
      ? []
      : createNode("paragraph", undefined, parseInline(tokens)),
});

const markdown = new MarkdownManager({
  extensions: [LinkReader, ItemTextReader, ...signatureExtensions],
  markedOptions: { breaks: true, gfm: true, tokenizer },
});

// WARNING: private use characters, which stand for syntax while Tiptap escapes the text around them.
const BACKSLASH = "\uE000";
const ENTITY = "\uE001";
const ENTITY_END = "\uE002";

const NOTHING = "\uE003";
const RULE = "\uE004";

const SEPARATOR = "\u200B";

const entity = (character: string) =>
  `${ENTITY}${character.codePointAt(0)}${ENTITY_END}`;

const EMPTY = "&nbsp;";

const RESERVED = /[\uE000-\uE004\u200B]/gu;

const spelled = (written: string) =>
  written
    .replaceAll(/^[\t ]+$/gmu, "")
    .replaceAll(BACKSLASH, "\\")
    .replaceAll(ENTITY, "&#")
    .replaceAll(ENTITY_END, ";")
    .replaceAll(NOTHING, EMPTY)
    .replaceAll(RULE, "***");

const isBreak = ({ text, type }: JSONContent) =>
  type === "hardBreak" || text === "\n";

const textNode = (text: string, marks: Marks = []) =>
  ({ marks, text, type: "text" }) satisfies JSONContent;

const keyOf = ({ marks = [] }: JSONContent) =>
  Arr.sort(
    marks.map(({ attrs, type }) => `${type} ${attrs?.href ?? ""}`),
    Order.String
  ).join("\n");

const withoutEdges = (node: JSONContent) => {
  const {
    before = "",
    after = "",
    words = "",
  } = /^(?<before>[\t ]*)(?<words>[\s\S]*?)(?<after>[\t ]*)$/u.exec(
    node.text ?? ""
  )?.groups ?? {};

  return [textNode(before), { ...node, text: words }, textNode(after)];
};

const pieces = (node: JSONContent) => {
  if (node.type === "image") {
    return [
      {
        ...node,
        marks: (node.marks ?? []).filter(({ type }) => type === "link"),
      },
    ];
  }

  if (isBreak(node)) {
    return [textNode("\n")];
  }

  return (node.text ?? "")
    .replaceAll(RESERVED, "")
    .split(/(?<break>\n)/u)
    .flatMap((text) =>
      text === "\n" ? [textNode(text)] : withoutEdges({ ...node, text })
    );
};

// WARNING: Markdown holds neither a mark on a space at its edge nor a space at the edge of a line.
const tidied = (content: readonly JSONContent[]) => {
  const runs: JSONContent[] = [];

  for (const node of content.flatMap<JSONContent>(pieces)) {
    const last = runs.at(-1);

    const isSame =
      last?.type === "text" &&
      node.type === "text" &&
      !isBreak(last) &&
      !isBreak(node) &&
      keyOf(last) === keyOf(node);

    if (isSame) {
      runs[runs.length - 1] = { ...last, text: `${last.text}${node.text}` };
    } else if (node.text !== "") {
      runs.push(node);
    }
  }

  return runs.flatMap((node, index) => {
    const { [index - 1]: before, [index + 1]: after } = runs;

    if (node.type !== "text" || isBreak(node)) {
      return [node];
    }

    let { text = "" } = node;
    text =
      before === undefined || isBreak(before)
        ? text.replace(/^[\t ]+/u, "")
        : text;
    text =
      after === undefined || isBreak(after)
        ? text.replace(/[\t ]+$/u, "")
        : text;

    return text === "" ? [] : [{ ...node, text }];
  });
};

const gistOf = (content: readonly JSONContent[]) =>
  tidied(content)
    .map((node) =>
      node.type === "image"
        ? writtenImage(node)
        : `${keyOf(node)}\n${node.text}`
    )
    .join("\n\n");

const LIST_OR_HEADING =
  /^(?<number>\d{1,9})?(?:(?<=\d)[).]|[+-]|#{1,6}|=+)(?=\s|$)|^-[\s-]*$/u;

const withoutSyntax = (node: JSONContent) => {
  const text = node.text ?? "";
  const { length } = LIST_OR_HEADING.exec(text)?.groups?.number ?? "";

  return LIST_OR_HEADING.test(text) && keyOf(node) === ""
    ? {
        ...node,
        text: `${text.slice(0, length)}${BACKSLASH}${text.slice(length)}`,
      }
    : node;
};

const hasMark = ({ marks = [] }: JSONContent, name: string) =>
  marks.some(({ type }) => type === name);

// WARNING: unless written by their codes, Markdown trims a hard space at an edge and ends a link at a bracket.
const coded = (node: JSONContent) => {
  if (node.text === undefined) {
    return node;
  }

  const unread = hasMark(node, "link")
    ? /^\u00A0+|\u00A0+$|[[\]]/gu
    : /^\u00A0+|\u00A0+$/gu;

  return {
    ...node,
    text: node.text.replaceAll(unread, (characters) =>
      characters.replaceAll(/[\s\S]/gu, entity)
    ),
  };
};

const writtenBreak = (
  runs: readonly JSONContent[],
  index: number,
  within: string
) => {
  const { [index - 1]: before, [index + 1]: after } = runs;

  // WARNING: a line that starts with `<u>` ends a list item.
  const isCut =
    within === "heading" ||
    (within === "listItem" &&
      after !== undefined &&
      hasMark(after, "underline"));

  const isLine =
    !isCut &&
    before !== undefined &&
    after !== undefined &&
    !isBreak(before) &&
    !isBreak(after);

  return textNode(isLine ? "\n" : entity("\n"));
};

const inlineOf = (
  content: readonly JSONContent[],
  { isApart, within }: { readonly isApart: boolean; readonly within: string }
) => {
  const runs = tidied(content);

  if (runs.length === 0) {
    return [textNode(NOTHING)];
  }

  return runs.flatMap((node, index) => {
    if (isBreak(node)) {
      return [writtenBreak(runs, index, within)];
    }

    const { [index - 1]: before } = runs;
    const isFirst = before === undefined || isBreak(before);
    const written = coded(isFirst ? withoutSyntax(node) : node);

    return isApart && !isFirst
      ? [textNode(entity(SEPARATOR)), written]
      : [written];
  });
};

const write = (content: JSONContent[]) =>
  spelled(markdown.serialize({ content, type: "doc" }));

const ENDING_HASHES = /(?<hash>#+)$/u;

const writtenBlock = (block: JSONContent, parent: string, isApart: boolean) => {
  const isHeading = block.type === "heading";

  const content = inlineOf(block.content ?? [], {
    isApart,
    within: isHeading ? "heading" : parent,
  });

  const last = content.at(-1);

  if (isHeading && last?.text !== undefined && keyOf(last) === "") {
    content[content.length - 1] = {
      ...last,
      text: last.text.replace(ENDING_HASHES, `${BACKSLASH}$<hash>`),
    };
  }

  return { ...block, content };
};

const TASK = /^(?<item>[\t >]*(?:[*+-]|\d{1,9}[).])\s+)(?=\[[ x]\]\s)/gimu;

const read = (source: string) =>
  markdown.parse(source.replaceAll(TASK, "$<item>\\")).content ?? [];

const isWhole = (block: JSONContent, written: JSONContent) => {
  const [first, ...others] = read(write([written]));

  return (
    others.length === 0 &&
    first?.type === block.type &&
    gistOf(first?.content ?? []) === gistOf(block.content ?? [])
  );
};

const hasWords = ({ type }: JSONContent) =>
  type === "paragraph" || type === "heading";

// WARNING: a bold colon right before a word reads back plain, unless an invisible character keeps them apart.
const readable = (node: JSONContent, parent = "doc"): JSONContent => {
  if (hasWords(node)) {
    const plain = writtenBlock(node, parent, false);

    return isWhole(node, plain) ? plain : writtenBlock(node, parent, true);
  }

  // WARNING: `---` right under the words of a list item makes a heading of them.
  if (node.type === "listItem") {
    return {
      ...node,
      content: node.content?.map((child) =>
        child.type === "horizontalRule"
          ? { content: [textNode(RULE)], type: "paragraph" }
          : readable(child, node.type)
      ),
    };
  }

  return node.content === undefined
    ? node
    : {
        ...node,
        content: node.content.map((child) => readable(child, node.type)),
      };
};

const NAME = "image-";

const mapImages = (
  node: JSONContent,
  change: (image: JSONContent) => JSONContent
): JSONContent => {
  if (node.type === "image") {
    return change(node);
  }

  return node.content === undefined
    ? node
    : {
        ...node,
        content: node.content.map((child) => mapImages(child, change)),
      };
};

/** The name that stands for a kept image in Markdown: `image-1` for the first of `images`, where it is added. */
export const nameImage = (images: string[], src: string) => {
  if (!images.includes(src)) {
    images.push(src);
  }

  return `${NAME}${images.indexOf(src) + 1}`;
};

export const toMarkdown = (signature: JSONContent) => {
  const images: string[] = [];

  const named = mapImages(signature, (image) => {
    const src = String(image.attrs?.src);

    if (!isKept(src)) {
      return image;
    }

    return {
      ...image,
      attrs: { ...image.attrs, src: nameImage(images, src) },
    };
  });

  const source = write((named.content ?? []).map((node) => readable(node)));

  return { images, source: source === EMPTY ? "" : source };
};

const withBreaks = (node: JSONContent): JSONContent[] => {
  if (node.type === "text") {
    return (node.text ?? "")
      .replaceAll(SEPARATOR, "")
      .split(/(?<break>\n)/u)
      .filter((text) => text !== "")
      .map((text) =>
        text === "\n" ? { type: "hardBreak" } : { ...node, text }
      );
  }

  if (node.content === undefined) {
    return [node];
  }

  const content = hasWords(node)
    ? node.content.flatMap((child) =>
        child.type === "paragraph" ? (child.content ?? []) : [child]
      )
    : node.content;

  const [first, ...others] = content;
  const isEmpty = others.length === 0 && first?.text?.trim() === EMPTY;

  return [{ ...node, content: isEmpty ? [] : content.flatMap(withBreaks) }];
};

export const imageNamed = (src: string, images: readonly string[]) =>
  src.startsWith(NAME) ? images[Number(src.slice(NAME.length)) - 1] : undefined;

/** The images some Markdown writes: each itself when `images` has its name, else the address or the name written. */
export const imagesWritten = (source: string, images: readonly string[]) => {
  const found: string[] = [];

  for (const node of read(source)) {
    mapImages(node, (image) => {
      const src = String(image.attrs?.src);
      found.push(imageNamed(src, images) ?? src);

      return image;
    });
  }

  return found;
};

/** The signature some Markdown writes. An image neither at an `https:` address nor among `images` stays the text it is. */
export const fromMarkdown = (source: string, images: readonly string[]) => {
  const resolved = (image: JSONContent) => {
    const src = String(image.attrs?.src);
    const kept = imageNamed(src, images);

    if (kept !== undefined) {
      return { ...image, attrs: { ...image.attrs, src: kept } };
    }

    return /^https:/iu.test(src)
      ? image
      : textNode(writtenImage({ ...image, marks: [] }), image.marks);
  };

  const content = read(source).flatMap((node) =>
    withBreaks(node).map((part) => mapImages(part, resolved))
  );

  return {
    content: content.length === 0 ? [{ type: "paragraph" }] : content,
    type: "doc",
  } satisfies JSONContent;
};
