import { m } from "@courriel/i18n/messages";
import { AlertDialog, AlertDialogContent } from "@courriel/ui/alert-dialog";
import type { Confirm } from "@courriel/ui/alert-dialog";

import { Question } from "#/modules/app/confirm-dialog.tsx";

export const EmptyTrashDialog = ({
  confirm,
}: {
  readonly confirm: Confirm<number>;
}) => (
  <AlertDialog controller={confirm.controller}>
    <AlertDialogContent<number>>
      {({ payload = 0 }) => (
        <Question
          action={m.mail_trash_empty()}
          description={m.mail_trash_empty_description({ count: payload })}
          title={m.mail_trash_empty_title()}
        />
      )}
    </AlertDialogContent>
  </AlertDialog>
);
