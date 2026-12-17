import {
  RiBold,
  RiDoubleQuotesL,
  RiItalic,
  RiListOrdered,
  RiListUnordered,
  RiUnderline,
} from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import { useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

interface Format {
  readonly icon: RemixiconComponentType;
  readonly label: () => string;
  readonly name: string;
  readonly toggle: (editor: Editor) => boolean;
}

const FORMATS: readonly Format[] = [
  {
    icon: RiBold,
    label: m.compose_bold,
    name: "bold",
    toggle: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    icon: RiItalic,
    label: m.compose_italic,
    name: "italic",
    toggle: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    icon: RiUnderline,
    label: m.compose_underline,
    name: "underline",
    toggle: (editor) => editor.chain().focus().toggleUnderline().run(),
  },
  {
    icon: RiListUnordered,
    label: m.compose_bullets,
    name: "bulletList",
    toggle: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    icon: RiListOrdered,
    label: m.compose_numbers,
    name: "orderedList",
    toggle: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    icon: RiDoubleQuotesL,
    label: m.compose_quote,
    name: "blockquote",
    toggle: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
];

export const FormatBar = ({ editor }: { readonly editor: Editor }) => {
  const active = useEditorState({
    editor,
    selector: ({ editor: shown }) =>
      FORMATS.flatMap(({ name }) => (shown.isActive(name) ? [name] : [])),
  });

  return (
    <div
      aria-label={m.compose_format()}
      className="bg-popover sticky -top-3 z-10 -mx-2 -mt-3 flex pt-2"
      role="toolbar"
    >
      {FORMATS.map(({ icon: Icon, label, name, toggle }) => (
        <Button
          aria-label={label()}
          aria-pressed={active.includes(name)}
          key={name}
          onClick={() => {
            toggle(editor);
          }}
          size="icon-sm"
          variant={active.includes(name) ? "secondary" : "ghost"}
        >
          <Icon aria-hidden />
        </Button>
      ))}
    </div>
  );
};
