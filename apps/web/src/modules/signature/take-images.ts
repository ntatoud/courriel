import { TextSelection } from "@tiptap/pm/state";
import type { EditorProps } from "@tiptap/pm/view";
import { Effect, Option } from "effect";

import { fitFile } from "#/modules/signature/fit-image.ts";
import type { FittedImage } from "#/modules/signature/fit-image.ts";

/** Adds the images `files` hold, all at once, then tells when one of them is none. */
export const takeImages = async (
  files: readonly File[],
  insert: (images: readonly FittedImage[]) => void,
  onRefuse: () => void
) => {
  const fitted = await Effect.runPromise(
    Effect.all(files.map((file) => Effect.option(fitFile(file))))
  );

  const images = fitted.flatMap(Option.toArray);

  if (images.length > 0) {
    insert(images);
  }

  if (images.length < files.length) {
    onRefuse();
  }
};

const hasWords = (html: string) =>
  new DOMParser()
    .parseFromString(html, "text/html")
    .body.textContent?.trim() !== "";

/** What an editor does with files: pasted, they are taken, unless words come with them, as from a sheet. */
export const imageEvents = (onFiles: (files: readonly File[]) => void) =>
  ({
    // WARNING: the element around the editor takes the files dropped, here too: this only puts the cursor there.
    handleDrop: (view, event, _slice, isMoved) => {
      const hasFiles = !isMoved && (event.dataTransfer?.files.length ?? 0) > 0;

      if (hasFiles) {
        const at = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });

        const { doc, tr } = view.state;

        view.dispatch(
          tr.setSelection(TextSelection.near(doc.resolve(at?.pos ?? 0)))
        );
      }

      return hasFiles;
    },
    handlePaste: (_view, { clipboardData }) => {
      const files = [...(clipboardData?.files ?? [])];

      const isFiles =
        files.length > 0 &&
        !hasWords(clipboardData?.getData("text/html") ?? "");

      if (isFiles) {
        onFiles(files);
      }

      return isFiles;
    },
  }) satisfies EditorProps;
