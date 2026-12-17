import { RiDeleteBin2Line, RiLoader4Line } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { SidebarMenuAction } from "@courriel/ui/sidebar";

import { EmptyTrashDialog } from "#/modules/mail/empty-trash-dialog.tsx";
import { useEmptyTrash } from "#/modules/mail/use-empty-trash.ts";

export const EmptyTrashAction = () => {
  const { confirm, emptyTrash, isCounting, isOffline } = useEmptyTrash();
  const label = m.mail_trash_empty();

  return (
    <>
      <SidebarMenuAction
        aria-label={label}
        aria-busy={isCounting}
        disabled={isOffline || isCounting}
        focusableWhenDisabled
        onClick={() => {
          void emptyTrash();
        }}
        title={label}
      >
        {isCounting ? (
          <RiLoader4Line aria-hidden className="motion-safe:animate-spin" />
        ) : (
          <RiDeleteBin2Line aria-hidden />
        )}
      </SidebarMenuAction>
      <EmptyTrashDialog confirm={confirm} />
    </>
  );
};
