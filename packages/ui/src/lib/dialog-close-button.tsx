import { RiCloseLine } from "@remixicon/react";
import { DialogClose } from "@ui-sdk/react/dialog";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

export function DialogCloseButton() {
  return (
    <DialogClose
      render={
        <Button
          variant="ghost"
          className="bg-secondary absolute top-4 right-4"
          size="icon-sm"
        />
      }
    >
      <RiCloseLine />
      <span className="sr-only">{m.ui_close()}</span>
    </DialogClose>
  );
}
