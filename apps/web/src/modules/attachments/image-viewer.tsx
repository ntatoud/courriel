import {
  RiArrowLeftLine,
  RiArrowRightLine,
  RiImageLine,
} from "@remixicon/react";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { useState } from "react";

import { formatFileSize } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { DialogTitle } from "@courriel/ui/dialog";

import type { AttachedFile } from "#/modules/attachments/attached-file.ts";
import { DownloadLink } from "#/modules/attachments/download-link.tsx";
import { Picture } from "#/modules/attachments/picture.tsx";

/** An image of a message, large, and the way to those next to it; to render in a dialog. */
export const ImageViewer = ({
  initialId,
  images,
}: {
  readonly initialId: string;
  readonly images: readonly AttachedFile[];
}) => {
  const [id, setId] = useState(initialId);
  const at = images.findIndex((image) => image.id === id);
  const image = images[at];
  const hasMany = images.length > 1;

  const step = (by: -1 | 1) => () => {
    setId(images.at((at + by) % images.length)?.id ?? id);
  };

  useHotkeys(
    [
      { callback: step(-1), hotkey: "ArrowLeft" },
      { callback: step(1), hotkey: "ArrowRight" },
    ],
    { enabled: hasMany }
  );

  if (image === undefined) {
    return null;
  }

  const { name, size, source } = image;

  return (
    <>
      <div className="flex items-start gap-2 pr-10">
        <div aria-live="polite" className="min-w-0 flex-1">
          <DialogTitle>
            <span className="block truncate leading-normal">{name}</span>
          </DialogTitle>
          <p className="text-muted-foreground flex gap-2 text-xs tabular-nums">
            <span>{formatFileSize(size)}</span>
            {hasMany ? (
              <span>
                {m.attachments_position({
                  index: at + 1,
                  total: images.length,
                })}
              </span>
            ) : null}
          </p>
        </div>
        {source instanceof File ? null : (
          <DownloadLink href={source} name={name} />
        )}
      </div>
      <div className="flex min-h-0 flex-col items-center gap-3">
        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
          <Picture
            alt={name}
            broken={
              <p className="text-muted-foreground flex flex-col items-center gap-2">
                <RiImageLine aria-hidden className="size-8" />
                {m.attachments_unshown()}
              </p>
            }
            className="bg-checkerboard max-h-full max-w-full rounded-md object-contain"
            key={id}
            pending={
              <RiImageLine
                aria-hidden
                className="text-muted-foreground size-8 animate-pulse motion-reduce:animate-none"
              />
            }
            source={source}
          />
        </div>
        {hasMany ? (
          <div className="flex gap-2">
            <Button
              aria-label={m.attachments_previous()}
              onClick={step(-1)}
              size="icon"
              variant="outline"
            >
              <RiArrowLeftLine aria-hidden />
            </Button>
            <Button
              aria-label={m.attachments_next()}
              onClick={step(1)}
              size="icon"
              variant="outline"
            >
              <RiArrowRightLine aria-hidden />
            </Button>
          </div>
        ) : null}
      </div>
    </>
  );
};
