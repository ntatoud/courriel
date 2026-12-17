import { RiLink } from "@remixicon/react";
import { useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@courriel/ui/popover";

import { LinkForm } from "#/modules/signature/link-form.tsx";
import { linkAt, removeLink, setLink } from "#/modules/signature/link.ts";

export const LinkButton = ({ editor }: { readonly editor: Editor }) => {
  const [isOpen, setIsOpen] = useState(false);

  const link = useEditorState({
    editor,
    selector: ({ editor: shown }) => linkAt(shown),
  });

  return (
    <Popover onOpenChange={setIsOpen} open={isOpen}>
      <PopoverTrigger
        render={
          <Button
            aria-label={m.signature_link()}
            aria-pressed={link !== null}
            size="icon-sm"
            variant={link === null ? "ghost" : "secondary"}
          />
        }
      >
        <RiLink aria-hidden />
      </PopoverTrigger>
      <PopoverContent initialFocus="input">
        <PopoverTitle>{m.signature_link()}</PopoverTitle>
        <LinkForm
          link={link}
          onRemove={() => {
            removeLink(editor);
            setIsOpen(false);
          }}
          onSave={(typed) => {
            setLink(editor, typed);
            setIsOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
};
