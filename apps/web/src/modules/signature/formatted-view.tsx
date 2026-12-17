import { Placeholder } from "@tiptap/extensions";
import type { EditorView } from "@tiptap/pm/view";
import { getHTMLFromFragment, useEditor } from "@tiptap/react";
import { Effect } from "effect";

import { m } from "@courriel/i18n/messages";

import { signatureExtensions } from "#/modules/compose/editor-extensions.ts";
import { FormatBar } from "#/modules/compose/format-bar.tsx";
import { SIGNATURE_FORMATS } from "#/modules/compose/formats.ts";
import { fitHtml } from "#/modules/signature/fit-image.ts";
import { ImageButton } from "#/modules/signature/image-button.tsx";
import { ImagePanel } from "#/modules/signature/image-panel.tsx";
import { LinkButton } from "#/modules/signature/link-button.tsx";
import { withSpaces } from "#/modules/signature/signature-html.ts";
import { signatureLimit } from "#/modules/signature/signature-limit.ts";
import { SignatureSurface } from "#/modules/signature/signature-surface.tsx";
import { attributesOf } from "#/modules/signature/signature-view.ts";
import type { SignatureView } from "#/modules/signature/signature-view.ts";
import { imageEvents, takeImages } from "#/modules/signature/take-images.ts";

const holdsImages = (html: string) =>
  html.includes("data:") && !html.includes("data-pm-slice");

export const FormattedView = ({
  descriptionId,
  html,
  label,
  onChange,
  onRefuse,
}: SignatureView & { readonly html: string }) => {
  const refuseImage = () => {
    onRefuse(m.signature_image_refused());
  };

  const add = (files: readonly File[]) => {
    void takeImages(
      files,
      (images) => {
        // WARNING: added where another image is selected, it would take its place.
        editor
          .chain()
          .setTextSelection(editor.state.selection.to)
          .insertContent(images.map((attrs) => ({ attrs, type: "image" })))
          .focus()
          .run();
      },
      refuseImage
    );
  };

  const addHtml = async (view: EditorView, pasted: string) => {
    const fitted = await Effect.runPromise(fitHtml(pasted));
    view.pasteHTML(fitted.html);

    if (!fitted.isWhole) {
      refuseImage();
    }
  };

  const events = imageEvents(add);

  const editor = useEditor({
    content: html,
    editorProps: {
      ...events,
      attributes: attributesOf({ descriptionId, label }),
      handlePaste: (view, event) => {
        const pasted = event.clipboardData?.getData("text/html") ?? "";

        if (events.handlePaste(view, event)) {
          return true;
        }

        if (!holdsImages(pasted)) {
          return false;
        }

        void addHtml(view, pasted);

        return true;
      },
    },
    extensions: [
      ...signatureExtensions,
      Placeholder.configure({ placeholder: m.signature_placeholder() }),
      signatureLimit(
        ({ content, type }) => getHTMLFromFragment(content, type.schema),
        () => {
          onRefuse(m.signature_too_large());
        }
      ),
    ],
    onUpdate: ({ editor: updated }) => {
      onChange(withSpaces(updated.getHTML()));
    },
  });

  return (
    <SignatureSurface
      bar={
        <FormatBar
          className="flex flex-wrap p-1"
          editor={editor}
          formats={SIGNATURE_FORMATS}
        >
          <LinkButton editor={editor} />
          <ImageButton onFiles={add} />
        </FormatBar>
      }
      editor={editor}
      onFiles={add}
    >
      <ImagePanel editor={editor} />
    </SignatureSurface>
  );
};
