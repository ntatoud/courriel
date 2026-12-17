import { useQueryClient } from "@tanstack/react-query";
import { Effect } from "effect";

import { labelFolder } from "@courriel/contracts/mail/folder";
import type { MailFilter } from "@courriel/contracts/mail/mail-filter";
import { useMutation } from "@courriel/effect-query/use-mutation";
import {
  failSubmit,
  FieldRefusedError,
  SubmitFailedError,
} from "@courriel/form";
import { m } from "@courriel/i18n/messages";
import { toast } from "@courriel/ui/toast";

import { api } from "#/lib/api.ts";
import { useAccount } from "#/modules/accounts/account-context.ts";
import { keepFilter } from "#/modules/filters/kept-filters.ts";
import { showLabelChange } from "#/modules/mail/mail-cache.ts";
import { refreshMail } from "#/modules/mail/mail-queries.ts";

const FROM_THE_FIRST = { seen: [], since: new Date(0) };

/** Keeps the filter `id`, or a new one, once its label is there and the mail it is to file at once is filed. */
export const useSaveFilter = (id: string | null, labels: readonly string[]) => {
  const account = useAccount();
  const queryClient = useQueryClient();
  const createLabel = useMutation(api.mail.createLabel.mutationOptions());
  const runFilters = useMutation(api.mail.runFilters.mutationOptions());

  const create = (name: string) =>
    createLabel.mutate({ payload: { name }, query: { account } }).pipe(
      Effect.catchTags(
        {
          LabelRefused: () =>
            Effect.fail(
              new FieldRefusedError("newLabel", m.mail_label_refused())
            ),
        },
        failSubmit(m.mail_label_failed())
      ),
      Effect.tap(() =>
        Effect.sync(() => {
          showLabelChange(queryClient, account, { from: null, to: name });
        })
      )
    );

  const fileExisting = (filter: typeof MailFilter.Type) =>
    runFilters
      .mutate({
        payload: { filters: [filter], progress: FROM_THE_FIRST },
        query: { account },
      })
      .pipe(
        Effect.map(({ filed }) => filed),
        Effect.catch(failSubmit(m.filters_existing_failed()))
      );

  return async (
    filter: typeof MailFilter.Type,
    { isExisting }: { readonly isExisting: boolean }
  ) => {
    const isNew = !labels.includes(labelFolder(filter.label));

    if (isNew) {
      await Effect.runPromise(create(filter.label));
    }

    const filed = isExisting
      ? await Effect.runPromise(fileExisting(filter))
      : 0;

    if (
      !keepFilter({ email: account, filter, id: id ?? crypto.randomUUID() })
    ) {
      throw new SubmitFailedError(m.filters_no_room());
    }

    toast.success(
      isExisting ? m.filters_saved_filed({ count: filed }) : m.filters_saved()
    );

    if (isNew || isExisting) {
      void refreshMail(queryClient, account);
    }
  };
};
