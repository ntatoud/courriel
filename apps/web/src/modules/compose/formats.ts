import {
  RiBold,
  RiDoubleQuotesL,
  RiH1,
  RiH2,
  RiH3,
  RiItalic,
  RiListOrdered,
  RiListUnordered,
  RiSeparator,
  RiStrikethrough,
  RiTextWrap,
  RiUnderline,
} from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import type { Editor } from "@tiptap/react";

import { m } from "@courriel/i18n/messages";

const SMALLEST = 3;

type Level = 1 | 2 | typeof SMALLEST;

export interface Format {
  readonly icon: RemixiconComponentType;
  /** Whether the selection has it; left out for what is only inserted. */
  readonly isActive?: (editor: Editor) => boolean;
  readonly label: () => string;
  readonly name: string;
  readonly toggle: (editor: Editor) => boolean;
}

const isActive = (name: string) => (editor: Editor) => editor.isActive(name);

const bold: Format = {
  icon: RiBold,
  isActive: isActive("bold"),
  label: m.compose_bold,
  name: "bold",
  toggle: (editor) => editor.chain().focus().toggleBold().run(),
};

const italic: Format = {
  icon: RiItalic,
  isActive: isActive("italic"),
  label: m.compose_italic,
  name: "italic",
  toggle: (editor) => editor.chain().focus().toggleItalic().run(),
};

const underline: Format = {
  icon: RiUnderline,
  isActive: isActive("underline"),
  label: m.compose_underline,
  name: "underline",
  toggle: (editor) => editor.chain().focus().toggleUnderline().run(),
};

const strike: Format = {
  icon: RiStrikethrough,
  isActive: isActive("strike"),
  label: m.compose_strike,
  name: "strike",
  toggle: (editor) => editor.chain().focus().toggleStrike().run(),
};

const headingOf = (level: Level, icon: RemixiconComponentType) =>
  ({
    icon,
    isActive: (editor) => editor.isActive("heading", { level }),
    label: () => m.compose_heading({ level }),
    name: `heading ${level}`,
    toggle: (editor) => editor.chain().focus().toggleHeading({ level }).run(),
  }) satisfies Format;

const bullets: Format = {
  icon: RiListUnordered,
  isActive: isActive("bulletList"),
  label: m.compose_bullets,
  name: "bulletList",
  toggle: (editor) => editor.chain().focus().toggleBulletList().run(),
};

const numbers: Format = {
  icon: RiListOrdered,
  isActive: isActive("orderedList"),
  label: m.compose_numbers,
  name: "orderedList",
  toggle: (editor) => editor.chain().focus().toggleOrderedList().run(),
};

const quote: Format = {
  icon: RiDoubleQuotesL,
  isActive: isActive("blockquote"),
  label: m.compose_quote,
  name: "blockquote",
  toggle: (editor) => editor.chain().focus().toggleBlockquote().run(),
};

const rule: Format = {
  icon: RiSeparator,
  label: m.compose_rule,
  name: "horizontalRule",
  toggle: (editor) => editor.chain().focus().setHorizontalRule().run(),
};

const lineBreak: Format = {
  icon: RiTextWrap,
  label: m.compose_line_break,
  name: "hardBreak",
  toggle: (editor) => editor.chain().focus().setHardBreak().run(),
};

export const MESSAGE_FORMATS = [
  bold,
  italic,
  underline,
  bullets,
  numbers,
  quote,
];

export const SIGNATURE_FORMATS = [
  bold,
  italic,
  underline,
  strike,
  headingOf(1, RiH1),
  headingOf(2, RiH2),
  headingOf(SMALLEST, RiH3),
  bullets,
  numbers,
  quote,
  rule,
  lineBreak,
];
