import type { Node } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import { Extension } from "@tiptap/react";

const MAX_BYTES = 500_000;

const bytesOf = (html: string) => new Blob([html]).size;

/** Whether `html` may take the place of `before`: within the limit, or at least lighter. */
export const hasRoomFor = (html: string, before: string) => {
  const bytes = bytesOf(html);

  return bytes <= MAX_BYTES || bytes < bytesOf(before);
};

export const signatureLimit = (
  htmlOf: (document: Node) => string,
  onRefuse: () => void
) =>
  Extension.create({
    addProseMirrorPlugins() {
      return [
        new Plugin({
          filterTransaction: (transaction, { doc }) => {
            if (!transaction.docChanged) {
              return true;
            }

            const hasRoom = hasRoomFor(htmlOf(transaction.doc), htmlOf(doc));

            if (!hasRoom) {
              onRefuse();
            }

            return hasRoom;
          },
        }),
      ];
    },
    name: "signatureLimit",
  });
