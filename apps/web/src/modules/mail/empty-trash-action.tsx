import { RiDeleteBin2Line } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { SidebarMenuAction } from "@courriel/ui/sidebar";

import { EmptyTrashDialog } from "#/modules/mail/empty-trash-dialog.tsx";
import { useEmptyTrash } from "#/modules/mail/use-empty-trash.ts";

export const EmptyTrashAction = () => {
  const { confirm, count, emptyTrash, isOffline } = useEmptyTrash();
  const label = m.mail_trash_empty();

  return (
    <>
      <SidebarMenuAction
        aria-label={label}
        disabled={isOffline}
        focusableWhenDisabled
        onClick={() => {
          void emptyTrash();
        }}
        title={label}
      >
        <RiDeleteBin2Line aria-hidden />
      </SidebarMenuAction>
      <EmptyTrashDialog confirm={confirm} count={count} />
    </>
  );
};
