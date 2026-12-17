import { Schema } from "effect";

import { validationMessage } from "@courriel/contracts/validation-message";
import { schemaFormOptions, useAppForm } from "@courriel/form";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { addressOf } from "#/modules/signature/link.ts";

const LinkSchema = Schema.Struct({
  link: Schema.Trim.check(
    Schema.isNonEmpty(validationMessage("validation_required")).abort(),
    Schema.makeFilter(
      (typed) => addressOf(typed) !== null,
      validationMessage("validation_link")
    )
  ),
});

const decode = Schema.decodeSync(LinkSchema);

export const LinkForm = ({
  link,
  onRemove,
  onSave,
}: {
  readonly link: string | null;
  readonly onRemove: () => void;
  readonly onSave: (link: string) => void;
}) => {
  const form = useAppForm({
    ...schemaFormOptions(LinkSchema, { link: link ?? "" }),
    onSubmit: ({ value }) => {
      onSave(decode(value).link);
    },
  });

  return (
    <form.AppForm>
      <form.Root className="flex flex-col gap-3">
        <form.AppField name="link">
          {(field) => (
            <field.Root>
              <field.Label>{m.signature_link_address()}</field.Label>
              <field.Text
                autoComplete="off"
                inputMode="url"
                placeholder="https://"
              />
            </field.Root>
          )}
        </form.AppField>
        <div className="flex flex-wrap gap-2">
          <form.SubmitButton>{m.signature_link_save()}</form.SubmitButton>
          {link === null ? null : (
            <Button onClick={onRemove} variant="ghost">
              {m.signature_link_remove()}
            </Button>
          )}
        </div>
      </form.Root>
    </form.AppForm>
  );
};
