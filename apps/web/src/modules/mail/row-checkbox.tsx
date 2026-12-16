import { m } from "@courriel/i18n/messages";
import { Checkbox } from "@courriel/ui/checkbox";

export const RowCheckbox = ({
  isSelected,
  isSelecting,
  onToggle,
}: {
  readonly isSelected: boolean;
  readonly isSelecting: boolean;
  readonly onToggle: (isRange: boolean) => void;
}) => (
  <div
    className={`absolute top-3.5 left-3 flex size-4 ${isSelecting ? "" : "opacity-0 focus-within:opacity-100 pointer-coarse:hidden pointer-fine:group-hover/row:opacity-100"}`}
  >
    <Checkbox
      aria-label={m.mail_select()}
      checked={isSelected}
      onCheckedChange={(_, { event }) => {
        onToggle(event instanceof MouseEvent && event.shiftKey);
      }}
    />
  </div>
);
