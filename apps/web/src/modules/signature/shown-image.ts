import type { Node } from "@tiptap/pm/model";
import { NodeSelection } from "@tiptap/pm/state";
import type { EditorState } from "@tiptap/pm/state";

import type { ImageAttributes } from "#/modules/compose/mail-image.ts";

const found = (node: Node | null, position: number) => {
  if (node?.type.name !== "image") {
    return null;
  }

  const attributes: ImageAttributes = node.attrs;

  return { attributes, marks: node.marks, position };
};

/** Also the image right before the cursor: there once it is added, where typing goes on without replacing it. */
export const shownImage = ({ selection }: EditorState) => {
  if (selection instanceof NodeSelection) {
    return found(selection.node, selection.from);
  }

  return selection.empty
    ? found(selection.$from.nodeBefore, selection.from - 1)
    : null;
};
