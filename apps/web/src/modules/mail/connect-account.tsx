import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Effect, Schema } from "effect";

import { MailCredentials } from "@courriel/contracts/mail/credentials";
import { useMutation } from "@courriel/effect-query/use-mutation";
import {
  failSubmit,
  schemaFormOptions,
  SubmitBlocked,
  SubmitFailedError,
  useAppForm,
} from "@courriel/form";
import type { FieldComponents } from "@courriel/form";
import { m } from "@courriel/i18n/messages";

import { api } from "#/lib/api.ts";
import { PageHeader } from "#/modules/app/page-header.tsx";
import { restartMail } from "#/modules/mail/mail-queries.ts";
import { useOffline } from "#/modules/offline/connection.ts";

const APP_PASSWORDS_URL = "https://myaccount.google.com/apppasswords";

const decode = Schema.decodeSync(MailCredentials);

const renderEmail = (field: FieldComponents) => (
  <field.Root>
    <field.Label>{m.mail_connect_email()}</field.Label>
    <field.Text autoComplete="email" type="email" />
  </field.Root>
);

const renderPassword = (field: FieldComponents) => (
  <field.Root>
    <field.Label>{m.mail_connect_password()}</field.Label>
    <field.Description>{m.mail_connect_password_help()}</field.Description>
    <field.Password autoComplete="off" />
  </field.Root>
);

export const ConnectAccount = ({
  account,
}: {
  readonly account: string | null;
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const connect = useMutation(api.mail.connect.mutationOptions());
  const offline = useOffline();

  const form = useAppForm({
    ...schemaFormOptions(MailCredentials, {
      appPassword: "",
      email: account ?? "",
    }),
    onSubmit: async ({ value }) => {
      const payload = decode(value);

      await Effect.runPromise(
        connect.mutate({ payload }).pipe(
          Effect.catchTags(
            {
              MailCredentialsRefused: (cause) =>
                Effect.fail(
                  new SubmitFailedError(m.mail_connect_refused(), { cause })
                ),
            },
            failSubmit(m.mail_connect_failed())
          )
        )
      );
      await queryClient.invalidateQueries({
        queryKey: api.mail.accounts.key(),
      });
      await restartMail(queryClient, payload.email);
      await navigate({
        params: { account: payload.email, folder: "inbox" },
        replace: true,
        to: "/mail/u/$account/$folder",
      });
    },
  });

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        description={
          account === null
            ? m.mail_connect_description()
            : m.accounts_refused_description({ email: account })
        }
        title={
          account === null
            ? m.mail_connect_title()
            : m.accounts_reconnect_title()
        }
      />
      <SubmitBlocked value={offline ? m.mail_connect_offline() : null}>
        <form.AppForm>
          <form.Root className="flex flex-col gap-6">
            <form.AppField name="email">{renderEmail}</form.AppField>
            <form.AppField name="appPassword">{renderPassword}</form.AppField>
            <a
              className="text-primary text-sm underline underline-offset-4"
              href={APP_PASSWORDS_URL}
              rel="noreferrer"
              target="_blank"
            >
              {m.mail_connect_password_link()}
            </a>
            <form.SubmitButton>{m.mail_connect_submit()}</form.SubmitButton>
          </form.Root>
        </form.AppForm>
      </SubmitBlocked>
    </div>
  );
};
