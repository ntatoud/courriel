import { useQuery } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";

import { labelFolder } from "@courriel/contracts/mail/folder";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { ListCard } from "@courriel/ui/list-card";
import { toast } from "@courriel/ui/toast";

import { AccountContext } from "#/modules/accounts/account-context.ts";
import { toastUndo } from "#/modules/app/undo-toast.tsx";
import { FilterDialog } from "#/modules/filters/filter-dialog.tsx";
import { FilterRow } from "#/modules/filters/filter-row.tsx";
import {
  deleteFilter,
  keepFilter,
  useFilters,
} from "#/modules/filters/kept-filters.ts";
import type { KeptFilter } from "#/modules/filters/kept-filters.ts";
import { foldersQuery } from "#/modules/mail/mail-queries.ts";
import { EachAccount } from "#/modules/settings/each-account.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

interface Editing {
  readonly filter: KeptFilter | null;
  readonly isOpen: boolean;
}

const AccountFilters = ({
  account,
  label,
}: {
  readonly account: string;
  readonly label: string;
}) => {
  const descriptionId = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const filters = useFilters(account);
  const { data: folders } = useQuery(foldersQuery(account));

  const [editing, setEditing] = useState<Editing>({
    filter: null,
    isOpen: false,
  });

  const remove = (filter: KeptFilter) => {
    deleteFilter(filter.id);
    // WARNING: the button goes away with its filter, and would take the keyboard's place in the page with it.
    addButton.current?.focus();

    toastUndo(m.filters_deleted(), () => {
      if (!keepFilter(filter)) {
        toast.error(m.filters_no_room());
      }
    });
  };

  return (
    <AccountContext value={account}>
      <SettingsRow
        description={m.filters_description()}
        descriptionId={descriptionId}
        isWide
        label={label}
      >
        {filters.length === 0 ? null : (
          <ListCard aria-label={label}>
            {filters.map((filter) => (
              <FilterRow
                isLabelGone={
                  folders?.every(
                    ({ id }) => id !== labelFolder(filter.filter.label)
                  ) ?? false
                }
                kept={filter}
                key={filter.id}
                onDelete={() => {
                  remove(filter);
                }}
                onEdit={() => {
                  setEditing({ filter, isOpen: true });
                }}
              />
            ))}
          </ListCard>
        )}
        <Button
          aria-describedby={descriptionId}
          className="self-start"
          onClick={() => {
            setEditing({ filter: null, isOpen: true });
          }}
          ref={addButton}
          variant="outline"
        >
          {m.filters_new()}
        </Button>
      </SettingsRow>
      <FilterDialog
        filter={editing.filter}
        isOpen={editing.isOpen}
        onClose={() => {
          setEditing({ filter: editing.filter, isOpen: false });
        }}
      />
    </AccountContext>
  );
};

export const FiltersSetting = () => (
  <EachAccount
    description={m.filters_description()}
    label={m.settings_group_filters()}
    labelOf={(email) => m.filters_of({ email })}
  >
    {(account, label) => <AccountFilters account={account} label={label} />}
  </EachAccount>
);
