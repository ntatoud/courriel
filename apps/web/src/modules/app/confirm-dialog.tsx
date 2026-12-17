import type { ReactNode } from "react";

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
  children,
  description,
  href,
  isDestructive = true,
  isReady = true,
  onConfirm,
  title,
}: Words & {
  /** What else there is to choose before the answer. */
  readonly children?: ReactNode;
  readonly isDestructive?: boolean;
  /** Whether there is yet something to confirm: the question may open before it knows. */
  readonly isReady?: boolean;
  /** Where confirming leads, in a new tab: a link, as a browser blocks a tab opened after the answer of `confirm`. */
  readonly href?: string | undefined;
  readonly onConfirm?: () => void;
}) => (
  <ExclusiveKeys>
    <AlertDialogHeader>
      <AlertDialogTitle>{title}</AlertDialogTitle>
      <AlertDialogDescription>{description}</AlertDialogDescription>
    </AlertDialogHeader>
    {children}
    <AlertDialogFooter>
      <AlertDialogCancel>{m.common_cancel()}</AlertDialogCancel>
      <AlertDialogConfirm
        disabled={!isReady}
        href={href}
        {...(onConfirm !== undefined && { onClick: onConfirm })}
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
