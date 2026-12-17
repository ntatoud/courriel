import { useQuery } from "@tanstack/react-query";
import { Schema } from "effect";
import { useState } from "react";

import { labelFolder, labelOf } from "@courriel/contracts/mail/folder";
import { LabelName } from "@courriel/contracts/mail/label-name";
import { FilterWords } from "@courriel/contracts/mail/mail-filter";
import type { MailFilter } from "@courriel/contracts/mail/mail-filter";
import { validationMessage } from "@courriel/contracts/validation-message";
import {
  FieldRefusedError,
  optionalText,
  schemaFormOptions,
  SubmitBlocked,
  useAppForm,
} from "@courriel/form";
import { m } from "@courriel/i18n/messages";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@courriel/ui/responsive-dialog";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { CheckChoice } from "#/modules/app/check-choice.tsx";
import { ExclusiveKeys } from "#/modules/app/exclusive-keys.tsx";
import type { KeptFilter } from "#/modules/filters/kept-filters.ts";
import { useSaveFilter } from "#/modules/filters/use-save-filter.ts";
import { foldersQuery } from "#/modules/mail/mail-queries.ts";
import { useOffline } from "#/modules/offline/connection.ts";

const NEW_LABEL = "new";

const FilterForm = Schema.Struct({
  from: optionalText(FilterWords),
  label: Schema.String.check(
    Schema.isNonEmpty(validationMessage("validation_required"))
  ),
  newLabel: optionalText(LabelName),
  subject: optionalText(FilterWords),
  to: optionalText(FilterWords),
});

const decode = Schema.decodeSync(FilterForm);

type Values = typeof FilterForm.Encoded;

const valuesOf = (
  { from, label, subject, to }: typeof MailFilter.Type,
  labels: readonly string[]
) => ({
  from: from ?? "",
  label: labels.find((id) => id === labelFolder(label)) ?? "",
  newLabel: "",
  subject: subject ?? "",
  to: to ?? "",
});

const wantedIn = (value: Values) => {
  const { label: chosen, newLabel, ...words } = decode(value);
  const label = chosen === NEW_LABEL ? newLabel : labelOf(chosen);

  if (Object.values(words).every((each) => each === null)) {
    throw new FieldRefusedError("from", m.filters_nothing());
  }

  if (label === null) {
    throw new FieldRefusedError("newLabel", m.validation_required());
  }

  return { ...words, label };
};

const FilterFields = ({
  filter,
  from,
  labels,
  onDone,
}: {
  readonly filter: KeptFilter | null;
  readonly from: string;
  readonly labels: readonly string[];
  readonly onDone: () => void;
}) => {
  const isOffline = useOffline();

  const [keepsInbox, setKeepsInbox] = useState(
    filter?.filter.keepsInbox ?? false
  );

  const [isExisting, setIsExisting] = useState(false);
  const save = useSaveFilter(filter?.id ?? null, labels);

  const form = useAppForm({
    ...schemaFormOptions(
      FilterForm,
      filter === null
        ? { from, label: "", newLabel: "", subject: "", to: "" }
        : valuesOf(filter.filter, labels)
    ),
    onSubmit: async ({ value }) => {
      await save({ ...wantedIn(value), keepsInbox }, { isExisting });
      onDone();
    },
  });

  const options = [
    ...labels.map((id) => ({ label: labelOf(id) ?? id, value: id })),
    { label: m.mail_label_new(), value: NEW_LABEL },
  ];

  return (
    <form.Subscribe selector={({ values }) => values.label === NEW_LABEL}>
      {(isNaming) => (
        <SubmitBlocked
          value={
            isOffline && (isNaming || isExisting) ? m.filters_offline() : null
          }
        >
          <form.AppForm>
            <form.Root className="flex flex-col gap-6">
              <form.AppField name="from">
                {(field) => (
                  <field.Root>
                    <field.Label>{m.mail_from()}</field.Label>
                    <field.Description>
                      {m.filters_from_help()}
                    </field.Description>
                    <field.Text autoComplete="off" />
                  </field.Root>
                )}
              </form.AppField>
              <form.AppField name="to">
                {(field) => (
                  <field.Root>
                    <field.Label>{m.compose_to()}</field.Label>
                    <field.Text autoComplete="off" />
                  </field.Root>
                )}
              </form.AppField>
              <form.AppField name="subject">
                {(field) => (
                  <field.Root>
                    <field.Label>{m.compose_subject()}</field.Label>
                    <field.Description>
                      {m.filters_subject_help()}
                    </field.Description>
                    <field.Text autoComplete="off" />
                  </field.Root>
                )}
              </form.AppField>
              <form.AppField name="label">
                {(field) => (
                  <field.Root>
                    <field.Label>{m.filters_label()}</field.Label>
                    <field.Select
                      options={options}
                      placeholder={m.filters_label_choose()}
                    />
                  </field.Root>
                )}
              </form.AppField>
              {isNaming ? (
                <form.AppField name="newLabel">
                  {(field) => (
                    <field.Root>
                      <field.Label>{m.filters_label_name()}</field.Label>
                      <field.Description>
                        {m.mail_label_name_help()}
                      </field.Description>
                      <field.Text autoComplete="off" />
                    </field.Root>
                  )}
                </form.AppField>
              ) : null}
              <CheckChoice
                help={m.filters_keeps_inbox_help()}
                isChecked={keepsInbox}
                label={m.filters_keeps_inbox()}
                onChange={setKeepsInbox}
              />
              <CheckChoice
                help={m.filters_existing_help()}
                isChecked={isExisting}
                label={m.filters_existing()}
                onChange={setIsExisting}
              />
              <form.DialogFooter>
                <form.SubmitButton>
                  {filter === null ? m.filters_create() : m.filters_save()}
                </form.SubmitButton>
              </form.DialogFooter>
            </form.Root>
          </form.AppForm>
        </SubmitBlocked>
      )}
    </form.Subscribe>
  );
};

/** Writes a filter of the account on screen: a new one when `filter` is `null`, for the mail of `from` if any, else that one. */
export const FilterDialog = ({
  filter,
  from = "",
  isOpen,
  onClose,
}: {
  readonly filter: KeptFilter | null;
  readonly from?: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) => {
  const { data: folders = [] } = useQuery(foldersQuery(useAccount()));

  return (
    <ResponsiveDialog
      onOpenChange={(isAsked) => {
        if (!isAsked) {
          onClose();
        }
      }}
      open={isOpen}
    >
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>
            {filter === null ? m.filters_new() : m.filters_edit()}
          </ResponsiveDialogTitle>
        </ResponsiveDialogHeader>
        <ExclusiveKeys>
          <FilterFields
            filter={filter}
            from={from}
            key={filter?.id ?? from}
            labels={folders.flatMap(({ id, role }) =>
              role === null ? [id] : []
            )}
            onDone={onClose}
          />
        </ExclusiveKeys>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
};
