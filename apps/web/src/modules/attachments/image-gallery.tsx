import { RiImageLine } from "@remixicon/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { formatFileSize } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  useDialogController,
} from "@courriel/ui/dialog";
import type { DialogController } from "@courriel/ui/dialog";

import { ExclusiveKeys } from "#/modules/app/exclusive-keys.tsx";
import type { AttachedFile } from "#/modules/attachments/attached-file.ts";
import { ImageViewer } from "#/modules/attachments/image-viewer.tsx";
import { Picture } from "#/modules/attachments/picture.tsx";

const MAX_UNASKED_BYTES = 5_000_000;

const ICON = (
  <RiImageLine aria-hidden className="text-muted-foreground size-6" />
);

const onceInView = (onSeen: () => void) => (tile: HTMLLIElement) => {
  const observer = new IntersectionObserver((entries) => {
    if (entries.some(({ isIntersecting }) => isIntersecting)) {
      observer.disconnect();
      onSeen();
    }
  });

  observer.observe(tile);

  return () => {
    observer.disconnect();
  };
};

const ImageTile = ({
  action,
  controller,
  image: { id, name, size, source },
}: {
  readonly action: ReactNode;
  readonly controller: DialogController;
  readonly image: AttachedFile;
}) => {
  const isHere = source instanceof File;
  const [isWanted, setIsWanted] = useState(isHere);
  const isAwaited = !isWanted && size <= MAX_UNASKED_BYTES;

  const want = () => {
    setIsWanted(true);
  };

  return (
    <li
      className="overflow-hidden rounded-md border text-sm sm:w-33"
      ref={isAwaited ? onceInView(want) : null}
    >
      <DialogTrigger
        aria-label={m.attachments_view({ name })}
        className="bg-muted focus-visible:ring-ring/50 flex h-26 w-full cursor-pointer items-center justify-center outline-none select-none focus-visible:ring-3 focus-visible:ring-inset"
        controller={controller}
        onClick={want}
        payload={id}
      >
        {isWanted ? (
          <Picture
            alt=""
            broken={ICON}
            className="bg-checkerboard max-h-full min-h-12 max-w-full min-w-12 object-cover"
            pending={ICON}
            source={source}
          />
        ) : (
          ICON
        )}
      </DialogTrigger>
      <div className="flex items-center gap-1 border-t py-1.5 pr-1 pl-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate" title={name}>
            {name}
          </p>
          <p className="text-muted-foreground text-xs tabular-nums">
            {formatFileSize(size)}
          </p>
        </div>
        {action}
      </div>
    </li>
  );
};

/** The images of a message, small, each opening large over the page. One on the server is downloaded whole, so only once in view, and a very large one only once opened. */
export const ImageGallery = <Each extends AttachedFile>({
  renderAction,
  images,
}: {
  readonly renderAction: (image: Each) => ReactNode;
  readonly images: readonly Each[];
}) => {
  const controller = useDialogController();

  return (
    <>
      {images.length === 0 ? null : (
        <ul className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {images.map((image) => (
            <ImageTile
              action={renderAction(image)}
              controller={controller}
              image={image}
              key={image.id}
            />
          ))}
        </ul>
      )}
      <Dialog controller={controller}>
        <DialogContent<string> initialFocus="content" size="full">
          {({ payload }) =>
            payload === undefined ? null : (
              <ExclusiveKeys>
                <ImageViewer
                  initialId={payload}
                  images={images}
                  key={payload}
                />
              </ExclusiveKeys>
            )
          }
        </DialogContent>
      </Dialog>
    </>
  );
};
