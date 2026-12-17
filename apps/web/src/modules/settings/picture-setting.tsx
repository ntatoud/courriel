import { Effect, Schema } from "effect";
import { useId, useRef } from "react";

import { validationMessage } from "@courriel/contracts/validation-message";
import {
  FieldRefusedError,
  schemaFormOptions,
  SubmitBlocked,
  SubmitFailedError,
  useAppForm,
} from "@courriel/form";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { toast } from "@courriel/ui/toast";

import { AccountAvatar } from "#/modules/accounts/account-avatar.tsx";
import {
  forgetPicture,
  savePicture,
  useAccountPicture,
} from "#/modules/accounts/account-picture.ts";
import { useOffline } from "#/modules/offline/connection.ts";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

const isHttps = (link: string) => URL.parse(link)?.protocol === "https:";

const PictureForm = Schema.Struct({
  link: Schema.Trim.check(
    Schema.isNonEmpty(validationMessage("validation_required")).abort(),
    Schema.makeFilter(isHttps, validationMessage("validation_https_link"))
  ),
});

const decode = Schema.decodeSync(PictureForm);

export const PictureSetting = ({ account }: { readonly account: string }) => {
  const descriptionId = useId();
  const control = useRef<HTMLDivElement>(null);
  const picture = useAccountPicture(account);
  const offline = useOffline();

  const form = useAppForm({
    ...schemaFormOptions(PictureForm, { link: picture?.link ?? "" }),
    onSubmit: async ({ value }) => {
      const isKept = await Effect.runPromise(
        savePicture(account, decode(value).link).pipe(
          Effect.catchTags({
            PictureNotKept: (cause) =>
              Effect.fail(
                new SubmitFailedError(m.settings_picture_no_room(), { cause })
              ),
            PictureUnreadable: () =>
              Effect.fail(
                new FieldRefusedError("link", m.settings_picture_unreadable())
              ),
          })
        )
      );

      if (isKept) {
        toast.success(m.settings_picture_saved());
      }
    },
  });

  const remove = () => {
    forgetPicture(account);
    form.reset({ link: "" });
    // WARNING: the button goes away with the picture, and would take the keyboard's place in the page with it.
    control.current?.querySelector("input")?.focus();
  };

  return (
    <SettingsRow
      description={m.settings_picture_description()}
      descriptionId={descriptionId}
      isWide
      label={m.settings_picture_of({ email: account })}
    >
      <div className="flex w-full items-start gap-3 pt-1" ref={control}>
        <AccountAvatar account={account} size="lg" />
        <SubmitBlocked value={offline ? m.settings_picture_offline() : null}>
          <form.AppForm>
            <form.Root className="flex min-w-0 flex-1 flex-wrap items-start gap-2">
              <form.AppField name="link">
                {(field) => (
                  <field.Root className="min-w-48 flex-1">
                    <field.Text
                      aria-describedby={descriptionId}
                      aria-label={m.settings_picture_link({ email: account })}
                      autoComplete="off"
                      inputMode="url"
                      placeholder="https://"
                    />
                  </field.Root>
                )}
              </form.AppField>
              <div className="flex items-center gap-2">
                <form.SubmitButton
                  aria-label={m.settings_picture_save_of({ email: account })}
                  variant="outline"
                >
                  {m.settings_picture_save()}
                </form.SubmitButton>
                {picture === null ? null : (
                  <Button
                    aria-label={m.settings_picture_remove_of({
                      email: account,
                    })}
                    onClick={remove}
                    variant="ghost"
                  >
                    {m.settings_picture_remove()}
                  </Button>
                )}
              </div>
            </form.Root>
          </form.AppForm>
        </SubmitBlocked>
      </div>
    </SettingsRow>
  );
};
