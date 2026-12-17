import { RiPriceTag3Line } from "@remixicon/react";

import { useLabelColors } from "#/modules/mail/label-colors.ts";
import type { LabelColor } from "#/modules/mail/label-colors.ts";

const FILLS = {
  blue: "fill-label-blue",
  green: "fill-label-green",
  orange: "fill-label-orange",
  pink: "fill-label-pink",
  purple: "fill-label-purple",
  red: "fill-label-red",
  teal: "fill-label-teal",
  yellow: "fill-label-yellow",
} as const satisfies Record<LabelColor, string>;

export const LabelIcon = ({ label }: { readonly label: string }) => {
  const color = useLabelColors().shownColor(label);

  return (
    <RiPriceTag3Line
      aria-hidden
      className={color === null ? undefined : FILLS[color]}
    />
  );
};
