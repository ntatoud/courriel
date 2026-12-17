import type { Editor } from "@tiptap/react";

import { shownImage } from "#/modules/signature/shown-image.ts";

interface LinkAttributes {
  readonly href?: string | null;
}

const WHOLE =
  /^(?:https?:\/\/[^\s/]+\S*|mailto:[^\s@]+@\S+|tel:\+?[\d().-]+)$/iu;

const EMAIL = /^[^\s:/@]+@[^\s:/@]+\.[^\s:/@]+$/u;
const PHONE = /^\+?\d[\d\s().-]{4,}$/u;
const SITE = /^[^\s:/@]+\.[^\s:/@.]{2,}(?::\d+)?(?:[/?#]\S*)?$/u;

/** The address a link goes to, from what the User types: a page, an email address, or a phone number. */
export const addressOf = (typed: string) => {
  if (WHOLE.test(typed)) {
    return typed;
  }

  if (EMAIL.test(typed)) {
    return `mailto:${typed}`;
  }

  if (PHONE.test(typed)) {
    return `tel:${typed.replaceAll(/[^\d+]/gu, "")}`;
  }

  return SITE.test(typed) ? `https://${typed}` : null;
};

export const linkAt = (editor: Editor) => {
  const image = shownImage(editor.state);

  const { href }: LinkAttributes =
    image === null
      ? editor.getAttributes("link")
      : (image.marks.find(({ type }) => type.name === "link")?.attrs ?? {});

  return href ?? null;
};

export const setLink = (editor: Editor, typed: string) => {
  const href = addressOf(typed);
  const image = shownImage(editor.state);
  const words = editor.chain().focus();

  if (href === null) {
    return;
  }

  if (image !== null) {
    words
      .command(({ tr }) => {
        tr.addMark(
          image.position,
          image.position + 1,
          editor.schema.mark("link", { href })
        );

        return true;
      })
      .run();
  } else if (editor.state.selection.empty && !editor.isActive("link")) {
    words
      .insertContent([
        {
          marks: [{ attrs: { href }, type: "link" }],
          text: typed,
          type: "text",
        },
        { text: " ", type: "text" },
      ])
      .run();
  } else {
    words.extendMarkRange("link").setLink({ href }).run();
  }
};

export const removeLink = (editor: Editor) => {
  const image = shownImage(editor.state);
  const words = editor.chain().focus();

  if (image === null) {
    words.extendMarkRange("link").unsetLink().run();
  } else {
    words
      .command(({ tr }) => {
        tr.removeMark(
          image.position,
          image.position + 1,
          editor.schema.marks.link
        );

        return true;
      })
      .run();
  }
};
