import { useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import type { ReactNode } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import type { Format } from "#/modules/compose/formats.ts";

/** The formats of an editor, and what else it inserts as `children`. */
export const FormatBar = ({
  children,
  className,
  editor,
  formats,
}: {
  readonly children?: ReactNode;
  readonly className: string;
  readonly editor: Editor;
  readonly formats: readonly Format[];
}) => {
  const active = useEditorState({
    editor,
    selector: ({ editor: shown }) =>
      Object.fromEntries(
        formats.map(({ isActive, name }) => [name, isActive?.(shown) === true])
      ),
  });

  return (
    <div aria-label={m.compose_format()} className={className} role="toolbar">
      {formats.map(({ icon: Icon, isActive, label, name, toggle }) => (
        <Button
          aria-label={label()}
          aria-pressed={isActive === undefined ? undefined : active[name]}
          key={name}
          onClick={() => {
            toggle(editor);
          }}
          size="icon-sm"
          variant={active[name] ? "secondary" : "ghost"}
        >
          <Icon aria-hidden />
        </Button>
      ))}
      {children}
    </div>
  );
};
