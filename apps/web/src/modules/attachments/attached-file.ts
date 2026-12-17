import { isHarmlessImage } from "@courriel/contracts/mail/harmless-image";

/** A file of a message: its `source` is a `File` of this device, or its address when the server holds it. */
export interface AttachedFile {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly source: File | string;
  readonly type: string;
}

/** The images of a message the app shows, and its `others`, which it has no preview for. */
export const splitImages = <Each extends AttachedFile>(
  files: readonly Each[]
) => ({
  images: files.filter(({ type }) => isHarmlessImage(type)),
  others: files.filter(({ type }) => !isHarmlessImage(type)),
});
