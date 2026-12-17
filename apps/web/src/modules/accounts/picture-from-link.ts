import { Data, Effect } from "effect";

const SIZE = 256;
const QUALITY = 0.9;
const TIMEOUT = "20 seconds";

class PictureUnreadable extends Data.TaggedError("PictureUnreadable") {}

const load = async (link: string, signal: AbortSignal) => {
  const image = new Image();
  // WARNING: not `fetch`, which the desktop app's policy blocks; without `crossOrigin`, the canvas could not be read.
  image.crossOrigin = "anonymous";
  image.referrerPolicy = "no-referrer";
  signal.addEventListener("abort", () => {
    image.src = "";
  });
  image.src = link;
  await image.decode();

  return image;
};

const squareOf = (image: HTMLImageElement) => {
  const { naturalHeight: height, naturalWidth: width } = image;
  const side = Math.min(width, height);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (side === 0 || context === null) {
    throw new Error("The picture cannot be drawn.");
  }

  const size = Math.min(side, SIZE);
  canvas.width = size;
  canvas.height = size;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    (width - side) / 2,
    (height - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size
  );

  return canvas.toDataURL("image/webp", QUALITY);
};

/** Asks for the picture at `link` once, with no referrer nor cookie, and gives its center as a small square `data:` URL. */
export const pictureFromLink = (link: string) =>
  Effect.tryPromise(async (signal) => squareOf(await load(link, signal))).pipe(
    Effect.timeout(TIMEOUT),
    Effect.mapError(() => new PictureUnreadable())
  );
