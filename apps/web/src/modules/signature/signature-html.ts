import { generateHTML, generateJSON } from "@tiptap/react";

import { signatureExtensions } from "#/modules/compose/editor-extensions.ts";
import {
  htmlSignature,
  isHtmlSignature,
} from "#/modules/compose/html-signature.ts";
import { isKept, isShown, writtenImage } from "#/modules/compose/mail-image.ts";
import {
  imagesOf,
  styledHtml,
  withImages,
} from "#/modules/compose/message-html.ts";
import type { FittedImage } from "#/modules/signature/fit-image.ts";
import {
  fromMarkdown,
  imageNamed,
  imagesWritten,
  nameImage,
  toMarkdown,
} from "#/modules/signature/signature-markdown.ts";

export const withSpaces = (html: string) =>
  html.replaceAll(/ (?= )/gu, "&nbsp;");

const bodyOf = (html: string) =>
  new DOMParser().parseFromString(html, "text/html").body;

/** A signature as the formats of the editor hold it: one in HTML loses its layout, and each of its cells is a line. */
export const formattedHtml = (html: string) => {
  if (!isHtmlSignature(html)) {
    return html;
  }

  const body = bodyOf(html);

  for (const cell of body.querySelectorAll("td, th")) {
    const line = cell.ownerDocument.createElement("div");
    line.append(...cell.childNodes);
    cell.replaceWith(line);
  }

  return body.innerHTML;
};

export interface OpenSource {
  readonly imagesIn: (written: string) => readonly string[];
  readonly source: string;
  readonly toHtml: (written: string) => string;
  readonly writtenImage: (image: FittedImage) => string;
}

// WARNING: each opening counts its own images: `image-1` of another names another image.
export const openMarkdown = (html: string) => {
  const { images, source } = toMarkdown(
    generateJSON(formattedHtml(html), signatureExtensions)
  );

  return {
    imagesIn: (written: string) => imagesWritten(written, images),
    source,
    toHtml: (written: string) =>
      withSpaces(
        generateHTML(fromMarkdown(written, images), signatureExtensions)
      ),
    writtenImage: ({ src, width }: FittedImage) =>
      writtenImage({ attrs: { src: nameImage(images, src), width } }),
  } satisfies OpenSource;
};

const linesOf = (html: string) =>
  [...bodyOf(html).children].map(({ outerHTML }) => outerHTML).join("\n");

// WARNING: an agent reads the names of the images in one form and may write them in the other: both count them alike.
export const openHtml = (html: string) => {
  const images: string[] = [];

  const written = isHtmlSignature(html)
    ? (bodyOf(html).firstElementChild?.innerHTML ?? "")
    : linesOf(styledHtml(html));

  const source = withImages(written, (src) =>
    isKept(src) ? nameImage(images, src) : src
  );

  return {
    imagesIn: (text: string) =>
      imagesOf(text).map((src) => imageNamed(src, images) ?? src),
    source,
    toHtml: (text: string) =>
      htmlSignature(
        withImages(text, (src) => {
          const kept = imageNamed(src, images) ?? src;

          return isShown(kept) ? kept : null;
        })
      ),
    writtenImage: ({ src, width }: FittedImage) =>
      `<img src="${nameImage(images, src)}" alt="" width="${width}">`,
  } satisfies OpenSource;
};
