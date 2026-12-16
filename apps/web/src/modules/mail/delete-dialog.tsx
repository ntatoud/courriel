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

export const DeleteDialog = ({
  confirm,
}: {
  readonly confirm: Confirm<null>;
}) => (
  <AlertDialog controller={confirm.controller}>
    <AlertDialogContent>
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
    </AlertDialogContent>
  </AlertDialog>
);
