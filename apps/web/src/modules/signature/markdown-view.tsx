import { Placeholder, UndoRedo } from "@tiptap/extensions";
import { Node, useEditor } from "@tiptap/react";

import { m } from "@courriel/i18n/messages";

import { writtenImage } from "#/modules/compose/mail-image.ts";
import { ImageButton } from "#/modules/signature/image-button.tsx";
import type { OpenMarkdown } from "#/modules/signature/signature-html.ts";
import { signatureLimit } from "#/modules/signature/signature-limit.ts";
import { SignatureSurface } from "#/modules/signature/signature-surface.tsx";
import { attributesOf } from "#/modules/signature/signature-view.ts";
import type { SignatureView } from "#/modules/signature/signature-view.ts";
import { imageEvents, takeImages } from "#/modules/signature/take-images.ts";

const sourceExtensions = [
  Node.create({ content: "source", name: "doc", topNode: true }),
  Node.create({
    code: true,
    content: "text*",
    marks: "",
    name: "source",
    parseHTML: () => [{ preserveWhitespace: "full", tag: "pre" }],
    renderHTML: () => [
      "pre",
      { class: "font-mono wrap-anywhere whitespace-pre-wrap" },
      0,
    ],
  }),
  Node.create({ group: "inline", name: "text" }),
  UndoRedo,
];

const sourceOf = (source: string) => ({
  content: [
    {
      content: source === "" ? [] : [{ text: source, type: "text" }],
      type: "source",
    },
  ],
  type: "doc",
});

export const MarkdownView = ({
  descriptionId,
  label,
  markdown,
  onChange,
  onRefuse,
}: SignatureView & { readonly markdown: OpenMarkdown }) => {
  const add = (files: readonly File[]) => {
    void takeImages(
      files,
      (images) => {
        const written = images.map(({ src, width }) =>
          writtenImage({ attrs: { src: markdown.nameOf(src), width } })
        );

        editor
          .chain()
          .insertContent({ text: written.join(" "), type: "text" })
          .focus()
          .run();
      },
      () => {
        onRefuse(m.signature_image_refused());
      }
    );
  };

  const editor = useEditor({
    content: sourceOf(markdown.source),
    editorProps: {
      ...imageEvents(add),
      attributes: {
        ...attributesOf({ descriptionId, label }),
        spellcheck: "false",
      },
    },
    extensions: [
      ...sourceExtensions,
      Placeholder.configure({
        placeholder: m.signature_markdown_placeholder(),
      }),
      signatureLimit(
        ({ textContent }) => markdown.toHtml(textContent),
        () => {
          onRefuse(m.signature_too_large());
        }
      ),
    ],
    onUpdate: ({ editor: updated }) => {
      onChange(markdown.toHtml(updated.state.doc.textContent));
    },
  });

  return (
    <SignatureSurface
      bar={
        <div className="flex p-1">
          <ImageButton onFiles={add} />
        </div>
      }
      editor={editor}
      onFiles={add}
    />
  );
};
