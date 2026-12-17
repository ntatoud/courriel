import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor } from "@tiptap/react";

import { m } from "@courriel/i18n/messages";

import { messageExtensions } from "#/modules/compose/editor-extensions.ts";
import { FormatBar } from "#/modules/compose/format-bar.tsx";
import { MESSAGE_FORMATS } from "#/modules/compose/formats.ts";

const TYPED_FORMATS = [
  "blockquote",
  "bold",
  "bulletList",
  "code",
  "italic",
  "orderedList",
  "strike",
];

const withoutImages = (html: string) => {
  // WARNING: cut from the editor itself, the image of a signature has to come back.
  if (html.includes("data-pm-slice")) {
    return html;
  }

  const page = new DOMParser().parseFromString(html, "text/html");

  for (const image of page.querySelectorAll("img")) {
    image.remove();
  }

  return page.documentElement.outerHTML;
};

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
      handleDrop: (_view, event, _slice, isMoved) =>
        !isMoved && (event.dataTransfer?.files.length ?? 0) > 0,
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
      transformPastedHTML: withoutImages,
    },
    enableInputRules: TYPED_FORMATS,
    extensions: [
      ...messageExtensions,
      Placeholder.configure({ placeholder: m.compose_body_placeholder() }),
    ],
    onUpdate: ({ editor: updated }) => {
      onChange(updated.getHTML());
    },
  });

  return (
    <>
      <FormatBar
        className="bg-popover sticky -top-3 z-10 -mx-2 -mt-3 flex pt-2"
        editor={editor}
        formats={MESSAGE_FORMATS}
      />
      <EditorContent className="flex-1 text-base md:text-sm" editor={editor} />
    </>
  );
};
