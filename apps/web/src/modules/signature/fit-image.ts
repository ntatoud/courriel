import { Data, Effect, Schema } from "effect";

import { IMAGE_TYPES, isKept } from "#/modules/compose/mail-image.ts";

/** The widest a signature shows an image, in pixels: what a mail client has room for. */
export const MAX_WIDTH = 600;

const QUALITY = 0.9;

const GIF = "image/gif";

class ImageUnreadable extends Data.TaggedError("ImageUnreadable") {}

const toBase64 = Schema.encodeSync(Schema.Uint8ArrayFromBase64);

const contentOf = async (file: Blob) =>
  `data:${file.type};base64,${toBase64(new Uint8Array(await file.arrayBuffer()))}`;

const scaledDown = (image: HTMLImageElement, type: string) => {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (context === null) {
    throw new Error("The image cannot be drawn.");
  }

  canvas.width = MAX_WIDTH;
  canvas.height = Math.max(
    1,
    Math.round((image.naturalHeight * MAX_WIDTH) / image.naturalWidth)
  );
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL(type, QUALITY);
};

const fit = async (content: string) => {
  const image = new Image();
  image.src = content;
  await image.decode();

  const { naturalWidth } = image;
  const type = /^data:(?<type>[^;]+);/u.exec(content)?.groups?.type ?? "";

  // WARNING: a canvas keeps one frame, so a GIF drawn on it would stop moving.
  return naturalWidth > MAX_WIDTH && type !== GIF
    ? { src: scaledDown(image, type), width: MAX_WIDTH }
    : { src: content, width: Math.min(naturalWidth, MAX_WIDTH) };
};

/** An image as a signature keeps it: the image itself, and its width in pixels. */
export interface FittedImage {
  readonly src: string;
  readonly width: number;
}

const fitContent = (content: string) =>
  isKept(content)
    ? Effect.tryPromise({
        catch: () => new ImageUnreadable(),
        try: async () => await fit(content),
      })
    : Effect.fail(new ImageUnreadable());

/** The image a file holds, as a signature keeps it. */
export const fitFile = (file: File) =>
  IMAGE_TYPES.includes(file.type)
    ? Effect.tryPromise({
        catch: () => new ImageUnreadable(),
        try: async () => await contentOf(file),
      }).pipe(Effect.flatMap(fitContent))
    : Effect.fail(new ImageUnreadable());

const fitInPage = (image: HTMLImageElement) =>
  fitContent(image.getAttribute("src") ?? "").pipe(
    Effect.map(({ src, width }) => {
      const asked = Number(image.getAttribute("width"));
      image.setAttribute("src", src);
      image.setAttribute("width", String(Math.min(asked || width, MAX_WIDTH)));

      return true;
    }),
    Effect.catch(() =>
      Effect.sync(() => {
        image.remove();

        return false;
      })
    )
  );

/** `html` with the images it holds as a signature keeps them, and whether all of them could be. */
export const fitHtml = (html: string) => {
  const page = new DOMParser().parseFromString(html, "text/html");
  const images = page.querySelectorAll<HTMLImageElement>('img[src^="data:"]');

  return Effect.all([...images].map(fitInPage)).pipe(
    Effect.map((fitted) => ({
      html: page.body.innerHTML,
      isWhole: fitted.every(Boolean),
    }))
  );
};
