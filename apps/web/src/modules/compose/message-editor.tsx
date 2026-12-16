import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";

import { m } from "@courriel/i18n/messages";

import { FormatBar } from "#/modules/compose/format-bar.tsx";

/** The words of the message. An image pasted alone is attached; pasted with text, as from a sheet, the text wins. */
export const MessageEditor = ({
  hasFocus,
  html,
  onChange,
  onFiles,
  onLeave,
}: {
  readonly hasFocus: boolean;
  readonly html: string;
  readonly onChange: (html: string) => void;
  readonly onFiles: (files: readonly File[]) => void;
  readonly onLeave: () => void;
}) => {
  const editor = useEditor({
    autofocus: hasFocus && "start",
    content: html,
    editorProps: {
      attributes: {
        "aria-label": m.compose_body(),
        "aria-multiline": "true",
        class: "message-editor min-h-32 outline-none",
        role: "textbox",
      },
      handleDrop: (_view, event) => (event.dataTransfer?.files.length ?? 0) > 0,
      // WARNING: the editor keeps Escape to itself, so the dialog around it would never close.
      handleKeyDown: (_view, { key }) => {
        if (key === "Escape") {
          onLeave();
        }

        return key === "Escape";
      },
      handlePaste: (_view, { clipboardData }) => {
        const types = clipboardData?.types ?? [];
        const files = [...(clipboardData?.files ?? [])];

        const isFiles = files.length > 0 && !types.includes("text/html");

        if (isFiles) {
          onFiles(files);
        }

        return isFiles;
      },
    },
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        heading: false,
        horizontalRule: false,
        link: { openOnClick: false },
      }),
      Placeholder.configure({ placeholder: m.compose_body_placeholder() }),
    ],
    onUpdate: ({ editor: updated }) => {
      onChange(updated.getHTML());
    },
  });

  return (
    <>
      <FormatBar editor={editor} />
      <EditorContent className="flex-1 text-base md:text-sm" editor={editor} />
    </>
  );
};
