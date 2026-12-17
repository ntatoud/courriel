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
  action,
  confirm,
  description,
  title,
}: {
  readonly action: string;
  readonly confirm: Confirm<null>;
  readonly description: string;
  readonly title: string;
}) => (
  <AlertDialog controller={confirm.controller}>
    <AlertDialogContent>
      <ExclusiveKeys>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.common_cancel()}</AlertDialogCancel>
          <AlertDialogConfirm variant="destructive">
            {action}
          </AlertDialogConfirm>
        </AlertDialogFooter>
      </ExclusiveKeys>
    </AlertDialogContent>
  </AlertDialog>
);
