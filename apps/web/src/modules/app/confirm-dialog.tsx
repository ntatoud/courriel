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

interface Words {
  readonly action: string;
  readonly description: string;
  readonly title: string;
}

/** What a question says, inside its `AlertDialogContent`: for one whose words depend on the payload it was asked with. */
export const Question = ({
  action,
  description,
  href,
  isDestructive = true,
  title,
}: Words & {
  readonly isDestructive?: boolean;
  /** Where confirming leads, in a new tab: a link, as a browser blocks a tab opened after the answer of `confirm`. */
  readonly href?: string | undefined;
}) => (
  <ExclusiveKeys>
    <AlertDialogHeader>
      <AlertDialogTitle>{title}</AlertDialogTitle>
      <AlertDialogDescription>{description}</AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel>{m.common_cancel()}</AlertDialogCancel>
      <AlertDialogConfirm
        href={href}
        variant={isDestructive ? "destructive" : "default"}
      >
        {action}
      </AlertDialogConfirm>
    </AlertDialogFooter>
  </ExclusiveKeys>
);

export const ConfirmDialog = ({
  confirm,
  ...words
}: Words & { readonly confirm: Confirm<null> }) => (
  <AlertDialog controller={confirm.controller}>
    <AlertDialogContent>
      <Question {...words} />
    </AlertDialogContent>
  </AlertDialog>
);
