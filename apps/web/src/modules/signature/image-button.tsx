import { RiImageAddLine } from "@remixicon/react";
import { useRef } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { IMAGE_TYPES } from "#/modules/compose/mail-image.ts";

export const ImageButton = ({
  onFiles,
}: {
  readonly onFiles: (files: readonly File[]) => void;
}) => {
  const chooser = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        accept={IMAGE_TYPES.join(",")}
        aria-label={m.signature_image_add()}
        className="cursor-pointer"
        hidden
        multiple
        onChange={({ target }) => {
          onFiles([...(target.files ?? [])]);
          target.value = "";
        }}
        ref={chooser}
        type="file"
      />
      <Button
        aria-label={m.signature_image_add()}
        onClick={() => {
          chooser.current?.click();
        }}
        size="icon-sm"
        variant="ghost"
      >
        <RiImageAddLine aria-hidden />
      </Button>
    </>
  );
};
