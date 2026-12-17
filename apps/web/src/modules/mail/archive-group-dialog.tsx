import { m } from "@courriel/i18n/messages";
import { AlertDialog, AlertDialogContent } from "@courriel/ui/alert-dialog";
import type { Confirm } from "@courriel/ui/alert-dialog";

import { Question } from "#/modules/app/confirm-dialog.tsx";
import type { HeldGroup } from "#/modules/mail/use-clear-group.ts";

const NONE: HeldGroup = { count: 0, name: "" };

export const ArchiveGroupDialog = ({
  confirm,
}: {
  readonly confirm: Confirm<HeldGroup>;
}) => (
  <AlertDialog controller={confirm.controller}>
    <AlertDialogContent<HeldGroup>>
      {({ payload = NONE }) => (
        <Question
          action={m.mail_archive()}
          description={m.mail_group_archive_description({
            count: payload.count,
          })}
          isDestructive={false}
          title={m.mail_group_archive_title({ name: payload.name })}
        />
      )}
    </AlertDialogContent>
  </AlertDialog>
);
