import { labelOf } from "@courriel/contracts/mail/folder";
import { Badge } from "@courriel/ui/badge";

import { useLabelColors } from "#/modules/mail/label-colors.ts";

/** The label a folder is, nothing for one of Gmail's own; `isShort` leaves out the labels it is under. */
export const LabelBadge = ({
  id,
  isShort = false,
}: {
  readonly id: string;
  readonly isShort?: boolean;
}) => {
  const { shownColor } = useLabelColors();
  const label = labelOf(id);

  if (label === null) {
    return null;
  }

  return (
    <Badge
      className={isShort ? "max-w-28" : undefined}
      variant={shownColor(label) ?? "secondary"}
    >
      <span className="truncate">
        {isShort ? label.split("/").at(-1) : label}
      </span>
    </Badge>
  );
};
