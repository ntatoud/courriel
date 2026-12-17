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

import { ExclusiveKeys } from "#/modules/app/exclusive-keys.tsx";

export const ConfirmDialog = ({
  action,
  confirm,
  description,
  isDestructive = true,
  title,
}: {
  readonly action: string;
  readonly confirm: Confirm<null>;
  readonly description: string;
  readonly isDestructive?: boolean;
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
          <AlertDialogConfirm
            variant={isDestructive ? "destructive" : "default"}
          >
            {action}
          </AlertDialogConfirm>
        </AlertDialogFooter>
      </ExclusiveKeys>
    </AlertDialogContent>
  </AlertDialog>
);
