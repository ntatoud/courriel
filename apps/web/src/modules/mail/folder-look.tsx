import {
  RiAlertLine,
  RiArchiveStackLine,
  RiDeleteBinLine,
  RiDraftLine,
  RiFlagLine,
  RiInboxLine,
  RiSendPlaneLine,
  RiStarLine,
} from "@remixicon/react";
import type { ReactElement } from "react";

import type { FolderRole } from "@courriel/contracts/mail/folder";
import { FOLDER_ROLES, labelOf } from "@courriel/contracts/mail/folder";
import { m } from "@courriel/i18n/messages";

import { LabelIcon } from "#/modules/mail/label-icon.tsx";

const LOOKS: Readonly<
  Record<
    FolderRole,
    { readonly icon: ReactElement; readonly name: () => string }
  >
> = {
  all: { icon: <RiArchiveStackLine aria-hidden />, name: m.mail_folder_all },
  drafts: { icon: <RiDraftLine aria-hidden />, name: m.mail_folder_drafts },
  important: {
    icon: <RiFlagLine aria-hidden />,
    name: m.mail_folder_important,
  },
  inbox: { icon: <RiInboxLine aria-hidden />, name: m.mail_folder_inbox },
  sent: { icon: <RiSendPlaneLine aria-hidden />, name: m.mail_folder_sent },
  spam: { icon: <RiAlertLine aria-hidden />, name: m.mail_folder_spam },
  starred: { icon: <RiStarLine aria-hidden />, name: m.mail_folder_starred },
  trash: { icon: <RiDeleteBinLine aria-hidden />, name: m.mail_folder_trash },
};

const roleOf = (id: string) => FOLDER_ROLES.find((role) => role === id);

export const folderIcon = (id: string) => {
  const role = roleOf(id);

  return role === undefined ? (
    <LabelIcon label={labelOf(id) ?? id} />
  ) : (
    LOOKS[role].icon
  );
};

/** A folder as the User reads it: Gmail's own in the app's Language, whatever the one of the account. */
export const folderName = (id: string) => {
  const role = roleOf(id);

  return role === undefined ? (labelOf(id) ?? id) : LOOKS[role].name();
};
