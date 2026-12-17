import type { LabelColor } from "#/modules/mail/label-colors.ts";

const FILLS = {
  blue: "bg-label-blue",
  green: "bg-label-green",
  orange: "bg-label-orange",
  pink: "bg-label-pink",
  purple: "bg-label-purple",
  red: "bg-label-red",
  teal: "bg-label-teal",
  yellow: "bg-label-yellow",
} as const satisfies Record<LabelColor, string>;

/** A dot of a color, hollow for none. */
export const LabelSwatch = ({
  color,
}: {
  readonly color: LabelColor | null;
}) => (
  <span
    aria-hidden
    className={`size-3 shrink-0 rounded-full ${color === null ? "border-muted-foreground border" : FILLS[color]}`}
  />
);
