import { RiFolderTransferLine, RiPriceTag3Line } from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";

import { m } from "@courriel/i18n/messages";
import {
  MenuCheckboxItem,
  MenuItem,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from "@courriel/ui/menu";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { folderName } from "#/modules/mail/folder-look.tsx";
import { useLabelColors } from "#/modules/mail/label-colors.ts";
import { LabelSwatch } from "#/modules/mail/label-swatch.tsx";
import type { Target } from "#/modules/mail/mail-act.ts";
import { foldersQuery } from "#/modules/mail/mail-queries.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";

const LabelName = ({ id }: { readonly id: string }) => {
  const name = folderName(id);
  const color = useLabelColors().shownColor(name);

  return (
    <>
      {name}
      {color === null ? null : <LabelSwatch color={color} />}
    </>
  );
};

/** The labels of the User in a menu: to move conversations to one, or to put them under several. */
export const LabelItems = ({
  targets,
}: {
  readonly targets: readonly Target[];
}) => {
  const { act, folder, isOffline } = useTriage();

  const { data: folders = [] } = useQuery(foldersQuery(useAccount()));

  const labels = folders.flatMap(({ id, role }) => (role === null ? [id] : []));

  if (labels.length === 0) {
    return null;
  }

  return (
    <>
      <MenuSub>
        <MenuSubTrigger disabled={isOffline}>
          <RiFolderTransferLine aria-hidden />
          {m.mail_move_to()}
        </MenuSubTrigger>
        <MenuSubContent>
          {labels.map((label) =>
            label === folder ? null : (
              <MenuItem
                key={label}
                onSelect={async () => {
                  await act({ _tag: "Move", to: label }, targets);
                }}
              >
                <LabelName id={label} />
              </MenuItem>
            )
          )}
        </MenuSubContent>
      </MenuSub>
      <MenuSub>
        <MenuSubTrigger disabled={isOffline}>
          <RiPriceTag3Line aria-hidden />
          {m.mail_labels()}
        </MenuSubTrigger>
        <MenuSubContent>
          {labels.map((label) => (
            <MenuCheckboxItem
              checked={targets.every(({ folders: held }) =>
                held.includes(label)
              )}
              key={label}
              onCheckedChange={(isOn) => {
                void act({ _tag: "Label", folder: label, isOn }, targets);
              }}
              value={label}
            >
              <LabelName id={label} />
            </MenuCheckboxItem>
          ))}
        </MenuSubContent>
      </MenuSub>
    </>
  );
};
