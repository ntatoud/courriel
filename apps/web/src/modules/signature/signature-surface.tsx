import { EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import type { ReactNode } from "react";

export const SignatureSurface = ({
  bar,
  children,
  editor,
  onFiles,
}: {
  readonly bar: ReactNode;
  readonly children?: ReactNode;
  readonly editor: Editor;
  readonly onFiles: (files: readonly File[]) => void;
}) => (
  <div
    className="focus-within:border-ring overflow-clip rounded-2xl border"
    onDragOver={(event) => {
      event.preventDefault();
    }}
    onDrop={(event) => {
      event.preventDefault();

      if (event.dataTransfer.files.length > 0) {
        onFiles([...event.dataTransfer.files]);
      }
    }}
    role="presentation"
  >
    {bar}
    <div
      className="bg-background text-foreground border-t text-base md:text-sm"
      data-color-scheme="light"
    >
      <EditorContent editor={editor} />
    </div>
    {children}
  </div>
);
