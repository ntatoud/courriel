import { Image } from "@tiptap/extension-image";
import type { JSONContent } from "@tiptap/react";

export const IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
];

const KEPT = new RegExp(`^data:(?:${IMAGE_TYPES.join("|")});base64,`, "u");

/** Whether `src` is the image itself, and not the address of one. */
export const isKept = (src: string) => KEPT.test(src);

/** Whether a message may show the image at `src`: the image itself, or an `https:` address. */
export const isShown = (src: string) => isKept(src) || /^https:/iu.test(src);

const widthOf = (element: HTMLElement) => {
  const written = /^\s*(?<pixels>\d+)(?:px)?\s*$/u.exec(
    element.getAttribute("width") ?? ""
  );

  return Number(written?.groups?.pixels) || null;
};

const WRITTEN =
  /^!\[(?<alt>(?:\\[\s\S]|[^\\\]])*)\]\((?:<(?<wrapped>[^<>\n]*)>|(?<plain>(?:[^\s<>()]|\([^\s<>()]*\))+))(?:\s+"(?<title>(?:\\[\s\S]|[^"\\])*)")?\)(?:\{width=(?<width>\d{1,4})\})?/u;

const encoded = (text: string) =>
  text
    .replaceAll(/\s+/gu, " ")
    .replaceAll(/["&[\\\]]/gu, (character) => `&#${character.codePointAt(0)};`);

const decoded = (text: string) =>
  text
    .replaceAll(/\\(?<kept>[\s\S])/gu, "$<kept>")
    .replaceAll(/&#(?<code>\d{1,6});/gu, (_match, code: string) =>
      String.fromCodePoint(Number(code))
    );

const addressOf = (url: string) => (/[\s()]/u.test(url) ? `<${url}>` : url);

export interface ImageAttributes {
  readonly alt?: string | null;
  readonly src?: string | null;
  readonly title?: string | null;
  readonly width?: number | null;
}

interface WrittenImage {
  readonly type?: string;
  readonly alt?: string;
  readonly plain?: string;
  readonly title?: string;
  readonly width?: string;
  readonly wrapped?: string;
}

const linkOf = ({ marks = [] }: JSONContent) => {
  const { href }: { readonly href?: string } =
    marks.find(({ type }) => type === "link")?.attrs ?? {};

  return href;
};

/** How Markdown writes an image: its size after it, in pixels, and its link around it. */
export const writtenImage = (image: JSONContent) => {
  const { alt, src, title, width }: ImageAttributes = image.attrs ?? {};
  const href = linkOf(image);
  const named = (title ?? "") === "" ? "" : ` "${encoded(title ?? "")}"`;
  const size = (width ?? 0) === 0 ? "" : `{width=${width}}`;
  const written = `![${encoded(alt ?? "")}](${addressOf(src ?? "")}${named})${size}`;

  return href === undefined ? written : `[${written}](${addressOf(href)})`;
};

/** An image among words, kept inside the message or at an `https:` address: its width is its size, and its height follows. */
export const MailImage = Image.extend({
  addAttributes() {
    return {
      alt: { default: "" },
      src: { default: null },
      title: { default: null },
      width: { default: null, parseHTML: widthOf },
    };
  },

  markdownTokenName: "mailImage",

  markdownTokenizer: {
    level: "inline",
    name: "mailImage",
    start: "![",
    tokenize: (source) => {
      const found = WRITTEN.exec(source);

      return found === null
        ? undefined
        : { ...found.groups, raw: found[0], type: "mailImage" };
    },
  },

  parseHTML() {
    return [
      {
        getAttrs: (element) =>
          isShown(element.getAttribute("src") ?? "") ? null : false,
        tag: "img[src]",
      },
    ];
  },

  parseMarkdown: (token, { createNode }) => {
    const { alt = "", plain, title, width, wrapped }: WrittenImage = token;

    return createNode("image", {
      alt: decoded(alt),
      src: wrapped ?? plain,
      title: title === undefined ? null : decoded(title),
      width: width === undefined ? null : Number(width),
    });
  },

  renderMarkdown: writtenImage,
}).configure({ inline: true });
