import { m } from "@courriel/i18n/messages";
import {
  MenuGroup,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from "@courriel/ui/menu";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { namedColors, noColorName } from "#/modules/mail/label-color-names.ts";
import { setLabelColor, useLabelColors } from "#/modules/mail/label-colors.ts";
import { LabelSwatch } from "#/modules/mail/label-swatch.tsx";

const NONE = "none";

export const LabelColorItems = ({ label }: { readonly label: string }) => {
  const account = useAccount();
  const { ownColor, shownColor } = useLabelColors();
  const colors = namedColors();

  return (
    <MenuSub>
      <MenuSubTrigger>{m.mail_label_color()}</MenuSubTrigger>
      <MenuSubContent className="w-64 max-w-(--available-width)">
        <MenuRadioGroup
          onValueChange={(value) => {
            const chosen = colors.find(({ color }) => color === value);
            setLabelColor(account, label, chosen?.color ?? null);
          }}
          value={ownColor(label) ?? NONE}
        >
          <MenuRadioItem closeOnSelect value={NONE}>
            <LabelSwatch color={null} />
            <span className="min-w-0 truncate">
              {noColorName(label, shownColor)}
            </span>
          </MenuRadioItem>
          {colors.map(({ color, name }) => (
            <MenuRadioItem closeOnSelect key={color} value={color}>
              <LabelSwatch color={color} />
              {name}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuGroup>
          <MenuGroupLabel>{m.mail_label_color_help()}</MenuGroupLabel>
        </MenuGroup>
      </MenuSubContent>
    </MenuSub>
  );
};
