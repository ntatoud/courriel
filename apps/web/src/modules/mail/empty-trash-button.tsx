import { RiDeleteBin2Line } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { EmptyTrashDialog } from "#/modules/mail/empty-trash-dialog.tsx";
import { useEmptyTrash } from "#/modules/mail/use-empty-trash.ts";

export const EmptyTrashButton = () => {
  const { confirm, count, emptyTrash, isOffline } = useEmptyTrash();

  return (
    <>
      <Button
        disabled={isOffline}
        focusableWhenDisabled
        onClick={() => {
          void emptyTrash();
        }}
        size="sm"
        variant="ghost"
      >
        <RiDeleteBin2Line aria-hidden />
        {m.mail_trash_empty()}
      </Button>
      <EmptyTrashDialog confirm={confirm} count={count} />
    </>
  );
};
