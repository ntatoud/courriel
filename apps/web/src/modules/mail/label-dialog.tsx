import { useQueryClient } from "@tanstack/react-query";
import { Effect, Schema } from "effect";

import { LabelName } from "@courriel/contracts/mail/label-name";
import { useMutation } from "@courriel/effect-query/use-mutation";
import {
  failSubmit,
  FieldRefusedError,
  optionalText,
  schemaFormOptions,
  SubmitBlocked,
  useAppForm,
} from "@courriel/form";
import type { FieldComponents } from "@courriel/form";
import { m } from "@courriel/i18n/messages";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@courriel/ui/responsive-dialog";

import { api } from "#/lib/api.ts";
import { useAccount } from "#/modules/accounts/account-context.ts";
import { ExclusiveKeys } from "#/modules/app/exclusive-keys.tsx";
import { refileFilters } from "#/modules/filters/kept-filters.ts";
import {
  LABEL_COLORS,
  namedColors,
  noColorName,
  renameLabelColors,
  setLabelColor,
  useLabelColors,
} from "#/modules/mail/label-colors.ts";
import { LabelSwatch } from "#/modules/mail/label-swatch.tsx";
import { showLabelChange } from "#/modules/mail/mail-cache.ts";
import { refreshMail } from "#/modules/mail/mail-queries.ts";
import { useOffline } from "#/modules/offline/connection.ts";

const LabelForm = Schema.Struct({
  color: optionalText(Schema.Literals(LABEL_COLORS)),
  name: LabelName,
});

const decode = Schema.decodeSync(LabelForm);

const renderName = (field: FieldComponents) => (
  <field.Root>
    <field.Label>{m.mail_label_name()}</field.Label>
    <field.Description>{m.mail_label_name_help()}</field.Description>
    <field.Text autoComplete="off" />
  </field.Root>
);

const colorOptions = () =>
  namedColors().map(({ color, name }) => ({
    icon: <LabelSwatch color={color} />,
    label: name,
    value: color,
  }));

const NameForm = ({
  label,
  onDone,
}: {
  readonly label: string | null;
  readonly onDone: (name: string) => Promise<void>;
}) => {
  const account = useAccount();
  const queryClient = useQueryClient();
  const create = useMutation(api.mail.createLabel.mutationOptions());
  const rename = useMutation(api.mail.renameLabel.mutationOptions());
  const isOffline = useOffline();
  const { ownColor, shownColor } = useLabelColors();

  const form = useAppForm({
    ...schemaFormOptions(LabelForm, {
      color: (label === null ? null : ownColor(label)) ?? "",
      name: label ?? "",
    }),
    onSubmit: async ({ value }) => {
      const { color, name } = decode(value);

      if (name !== label) {
        await Effect.runPromise(
          (label === null
            ? create.mutate({ payload: { name }, query: { account } })
            : rename.mutate({
                payload: { name: label, to: name },
                query: { account },
              })
          ).pipe(
            Effect.catchTags(
              {
                LabelRefused: () =>
                  Effect.fail(
                    new FieldRefusedError("name", m.mail_label_refused())
                  ),
              },
              failSubmit(m.mail_label_failed())
            )
          )
        );
      }

      if (label !== null) {
        renameLabelColors(account, label, name);
        refileFilters(account, { from: label, to: name });
      }

      setLabelColor(account, name, color);

      if (name !== label) {
        showLabelChange(queryClient, account, { from: label, to: name });
      }

      await onDone(name);

      if (name !== label) {
        await refreshMail(queryClient, account);
      }
    },
  });

  return (
    <form.Subscribe selector={({ values }) => values.name.trim()}>
      {(typed) => (
        <SubmitBlocked
          value={isOffline && typed !== label ? m.mail_label_offline() : null}
        >
          <form.AppForm>
            <form.Root className="flex flex-col gap-6">
              <form.AppField name="name">{renderName}</form.AppField>
              <form.AppField name="color">
                {(field) => (
                  <field.Root>
                    <field.Label>{m.mail_label_color()}</field.Label>
                    <field.Description>
                      {m.mail_label_color_help()}
                    </field.Description>
                    <field.Select
                      noneLabel={noColorName(typed, shownColor)}
                      options={colorOptions()}
                    />
                  </field.Root>
                )}
              </form.AppField>
              <form.DialogFooter>
                <form.SubmitButton>
                  {label === null
                    ? m.mail_label_create()
                    : m.mail_label_rename()}
                </form.SubmitButton>
              </form.DialogFooter>
            </form.Root>
          </form.AppForm>
        </SubmitBlocked>
      )}
    </form.Subscribe>
  );
};

/** Names a label: a new one when `label` is `null`, else that one. */
export const LabelDialog = ({
  isOpen,
  label,
  onClose,
  onDone,
}: {
  readonly isOpen: boolean;
  readonly label: string | null;
  readonly onClose: () => void;
  readonly onDone: (name: string) => Promise<void>;
}) => (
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
          {label === null ? m.mail_label_new() : m.mail_label_rename_title()}
        </ResponsiveDialogTitle>
      </ResponsiveDialogHeader>
      <ExclusiveKeys>
        <NameForm key={label} label={label} onDone={onDone} />
      </ExclusiveKeys>
    </ResponsiveDialogContent>
  </ResponsiveDialog>
);
