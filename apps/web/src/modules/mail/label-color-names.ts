import { m } from "@courriel/i18n/messages";

import { groupOf, LABEL_COLORS } from "#/modules/mail/label-colors.ts";
import type { LabelColor } from "#/modules/mail/label-colors.ts";

const NAMES: Readonly<Record<LabelColor, () => string>> = {
  blue: m.mail_label_color_blue,
  green: m.mail_label_color_green,
  orange: m.mail_label_color_orange,
  pink: m.mail_label_color_pink,
  purple: m.mail_label_color_purple,
  red: m.mail_label_color_red,
  teal: m.mail_label_color_teal,
  yellow: m.mail_label_color_yellow,
};

/** What a label without a color of its own looks like: the label it is under, when that one shows a color. */
export const noColorName = (
  label: string,
  shownColor: (label: string) => LabelColor | null
) => {
  const group = groupOf(label);

  return group === null || shownColor(group) === null
    ? m.mail_label_color_none()
    : m.mail_label_color_inherited({ name: group });
};

export const namedColors = () =>
  LABEL_COLORS.map((color) => ({ color, name: NAMES[color]() }));
