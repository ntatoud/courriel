import { RiDeleteBin2Line, RiLoader4Line } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { EmptyTrashDialog } from "#/modules/mail/empty-trash-dialog.tsx";
import { useEmptyTrash } from "#/modules/mail/use-empty-trash.ts";

export const EmptyTrashButton = () => {
  const { confirm, emptyTrash, isCounting, isOffline } = useEmptyTrash();

  return (
    <>
      <Button
        aria-busy={isCounting}
        disabled={isOffline || isCounting}
        focusableWhenDisabled
        onClick={() => {
          void emptyTrash();
        }}
        size="sm"
        variant="ghost"
      >
        {isCounting ? (
          <RiLoader4Line aria-hidden className="motion-safe:animate-spin" />
        ) : (
          <RiDeleteBin2Line aria-hidden />
        )}
        {m.mail_trash_empty()}
      </Button>
      <EmptyTrashDialog confirm={confirm} />
    </>
  );
};
