import { RiDeleteBinLine } from "@remixicon/react";
import { useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { useId } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Input } from "@courriel/ui/input";
import { Label } from "@courriel/ui/label";

import { MAX_WIDTH } from "#/modules/signature/fit-image.ts";
import { shownImage } from "#/modules/signature/shown-image.ts";

const STEP = 10;

const shownWidth = (editor: Editor, position: number) => {
  const shown = editor.view.nodeDOM(position);

  return shown instanceof HTMLElement && shown.offsetWidth > 0
    ? shown.offsetWidth
    : MAX_WIDTH;
};

export const ImagePanel = ({ editor }: { readonly editor: Editor }) => {
  const id = useId();

  const image = useEditorState({
    editor,
    selector: ({ editor: shown }) => {
      const found = shownImage(shown.state);

      return found === null
        ? null
        : {
            alt: found.attributes.alt ?? "",
            position: found.position,
            width: found.attributes.width ?? shownWidth(shown, found.position),
          };
    },
  });

  if (image === null) {
    return null;
  }

  const change = (name: "alt" | "width", value: number | string) => {
    editor.commands.command(({ tr }) => {
      // WARNING: `updateAttributes` would put another image in its place, and lose the selection.
      tr.setNodeAttribute(image.position, name, value);

      return true;
    });
  };

  return (
    <fieldset
      aria-label={m.signature_image()}
      className="flex flex-col gap-3 border-t p-3"
    >
      <div className="flex items-center gap-3">
        <Label htmlFor={`${id}-width`}>{m.signature_image_width()}</Label>
        <input
          aria-valuetext={m.signature_image_pixels({ width: image.width })}
          className="accent-primary h-9 min-w-0 flex-1 cursor-pointer"
          id={`${id}-width`}
          max={MAX_WIDTH}
          min={STEP}
          onChange={({ target }) => {
            change("width", target.valueAsNumber);
          }}
          step={STEP}
          type="range"
          value={image.width}
        />
        <output
          className="text-muted-foreground text-sm tabular-nums"
          htmlFor={`${id}-width`}
        >
          {m.signature_image_pixels({ width: image.width })}
        </output>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-alt`}>{m.signature_image_alt()}</Label>
        <Input
          autoComplete="off"
          id={`${id}-alt`}
          onValueChange={(alt) => {
            change("alt", alt);
          }}
          placeholder={m.signature_image_alt_hint()}
          value={image.alt}
        />
      </div>
      <Button
        className="self-start"
        onClick={() => {
          editor
            .chain()
            .deleteRange({ from: image.position, to: image.position + 1 })
            .focus()
            .run();
        }}
        size="sm"
        variant="ghost"
      >
        <RiDeleteBinLine aria-hidden />
        {m.signature_image_remove()}
      </Button>
    </fieldset>
  );
};
