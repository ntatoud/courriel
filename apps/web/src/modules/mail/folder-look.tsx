import {
  RiAlertLine,
  RiArchiveStackLine,
  RiDeleteBinLine,
  RiDiscussLine,
  RiDraftLine,
  RiFlagLine,
  RiGroupLine,
  RiInboxLine,
  RiMegaphoneLine,
  RiSendPlaneLine,
  RiStarLine,
  RiTruckLine,
} from "@remixicon/react";
import type { ReactElement } from "react";

import { categoryOf } from "@courriel/contracts/mail/category";
import type { Category } from "@courriel/contracts/mail/category";
import type { FolderRole } from "@courriel/contracts/mail/folder";
import { FOLDER_ROLES, labelOf } from "@courriel/contracts/mail/folder";
import { m } from "@courriel/i18n/messages";

import { LabelIcon } from "#/modules/mail/label-icon.tsx";

interface Look {
  readonly icon: ReactElement;
  readonly name: () => string;
}

const CATEGORY_LOOKS: Readonly<Record<Category, Look>> = {
  forums: { icon: <RiDiscussLine aria-hidden />, name: m.mail_category_forums },
  promotions: {
    icon: <RiMegaphoneLine aria-hidden />,
    name: m.mail_category_promotions,
  },
  social: { icon: <RiGroupLine aria-hidden />, name: m.mail_category_social },
  updates: { icon: <RiTruckLine aria-hidden />, name: m.mail_category_updates },
};

const LOOKS: Readonly<Record<FolderRole, Look>> = {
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

const lookOf = (id: string) => {
  const category = categoryOf(id);
  const role = FOLDER_ROLES.find((known) => known === id);

  if (category !== null) {
    return CATEGORY_LOOKS[category];
  }

  return role === undefined ? null : LOOKS[role];
};

export const folderIcon = (id: string) =>
  lookOf(id)?.icon ?? <LabelIcon label={labelOf(id) ?? id} />;

/** A folder as the User reads it: Gmail's own in the app's Language, whatever the one of the account. */
export const folderName = (id: string) =>
  lookOf(id)?.name() ?? labelOf(id) ?? id;
