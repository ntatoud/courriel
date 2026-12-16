import { m } from "@courriel/i18n/messages";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogConfirm,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@courriel/ui/alert-dialog";
import type { Confirm } from "@courriel/ui/alert-dialog";

import { ExclusiveKeys } from "#/modules/mail/exclusive-keys.tsx";

export const DeleteDialog = ({
  confirm,
}: {
  readonly confirm: Confirm<null>;
}) => (
  <AlertDialog controller={confirm.controller}>
    <AlertDialogContent>
      <ExclusiveKeys>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.mail_delete_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {m.mail_delete_description()}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.common_cancel()}</AlertDialogCancel>
          <AlertDialogConfirm variant="destructive">
            {m.mail_delete()}
          </AlertDialogConfirm>
        </AlertDialogFooter>
      </ExclusiveKeys>
    </AlertDialogContent>
  </AlertDialog>
);
