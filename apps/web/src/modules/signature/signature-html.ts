import { generateHTML, generateJSON } from "@tiptap/react";

import { signatureExtensions } from "#/modules/compose/editor-extensions.ts";
import {
  fromMarkdown,
  imagesWritten,
  nameImage,
  toMarkdown,
} from "#/modules/signature/signature-markdown.ts";

export const withSpaces = (html: string) =>
  html.replaceAll(/ (?= )/gu, "&nbsp;");

// WARNING: each opening counts its own images: `image-1` of another names another image.
export const openMarkdown = (html: string) => {
  const { images, source } = toMarkdown(
    generateJSON(html, signatureExtensions)
  );

  return {
    imagesIn: (written: string) => imagesWritten(written, images),
    nameOf: (src: string) => nameImage(images, src),
    source,
    toHtml: (written: string) =>
      withSpaces(
        generateHTML(fromMarkdown(written, images), signatureExtensions)
      ),
  };
};

export type OpenMarkdown = ReturnType<typeof openMarkdown>;
