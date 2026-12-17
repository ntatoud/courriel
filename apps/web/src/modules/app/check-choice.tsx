import { useId } from "react";

import { Checkbox } from "@courriel/ui/checkbox";
import { Label } from "@courriel/ui/label";

/** Something more to do, or not, with what a dialog is about to do. */
export const CheckChoice = ({
  help,
  isChecked,
  label,
  onChange,
}: {
  readonly help: string;
  readonly isChecked: boolean;
  readonly label: string;
  readonly onChange: (isChecked: boolean) => void;
}) => {
  const boxId = useId();
  const helpId = useId();

  return (
    <div className="flex items-start gap-3">
      <Checkbox
        aria-describedby={helpId}
        checked={isChecked}
        id={boxId}
        onCheckedChange={(checked) => {
          onChange(checked === true);
        }}
      />
      <div className="flex flex-col gap-1.5">
        <Label className="leading-snug" htmlFor={boxId}>
          {label}
        </Label>
        <p className="text-muted-foreground text-sm" id={helpId}>
          {help}
        </p>
      </div>
    </div>
  );
};
