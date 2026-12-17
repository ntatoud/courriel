import { m } from "@courriel/i18n/messages";
import { AlertDialog, AlertDialogContent } from "@courriel/ui/alert-dialog";
import type { Confirm } from "@courriel/ui/alert-dialog";

import { Question } from "#/modules/app/confirm-dialog.tsx";
import type { TrashCount } from "#/modules/mail/use-empty-trash.ts";

const descriptionOf = (count: TrashCount) => {
  if (count === null) {
    return m.mail_trash_counting();
  }

  if (count === "failed") {
    return m.mail_trash_count_failed();
  }

  return count === 0
    ? m.mail_trash_already_empty()
    : m.mail_trash_empty_description({ count });
};

export const EmptyTrashDialog = ({
  confirm,
  count,
}: {
  readonly confirm: Confirm<null>;
  readonly count: TrashCount;
}) => (
  <AlertDialog controller={confirm.controller}>
    <AlertDialogContent>
      <Question
        action={m.mail_trash_empty()}
        description={descriptionOf(count)}
        isReady={count !== null && count !== "failed" && count > 0}
        title={m.mail_trash_empty_title()}
      />
    </AlertDialogContent>
  </AlertDialog>
);
