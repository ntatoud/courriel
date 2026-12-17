import { Match } from "effect";

import { m } from "@courriel/i18n/messages";
import { AlertDialog, AlertDialogContent } from "@courriel/ui/alert-dialog";
import type { Confirm } from "@courriel/ui/alert-dialog";

import { Question } from "#/modules/app/confirm-dialog.tsx";
import type { Leaving } from "#/modules/mail/use-unsubscribe.ts";

const questionOf = ({ email, way }: Leaving) =>
  Match.valueTags(way, {
    Mail: () => ({
      action: m.mail_unsubscribe(),
      description: m.mail_unsubscribe_mail_description({ email }),
    }),
    OneClick: () => ({
      action: m.mail_unsubscribe(),
      description: m.mail_unsubscribe_request_description(),
    }),
    Page: ({ url }) => ({
      action: m.mail_unsubscribe_page_open(),
      description: m.mail_unsubscribe_page_description(),
      href: url,
    }),
  });

export const UnsubscribeDialog = ({
  confirm,
}: {
  readonly confirm: Confirm<Leaving>;
}) => (
  <AlertDialog controller={confirm.controller}>
    <AlertDialogContent<Leaving>>
      {({ payload }) =>
        payload === undefined ? null : (
          <Question
            isDestructive={false}
            title={m.mail_unsubscribe_title({ name: payload.name })}
            {...questionOf(payload)}
          />
        )
      }
    </AlertDialogContent>
  </AlertDialog>
);
