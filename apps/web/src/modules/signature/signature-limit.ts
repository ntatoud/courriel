import type { Node } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import { Extension } from "@tiptap/react";

const MAX_BYTES = 500_000;

const bytesOf = (html: string) => new Blob([html]).size;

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

            const bytes = bytesOf(htmlOf(transaction.doc));
            const hasRoom = bytes <= MAX_BYTES || bytes < bytesOf(htmlOf(doc));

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
