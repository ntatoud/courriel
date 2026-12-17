import { useId, useState } from "react";

import { m } from "@courriel/i18n/messages";
import { AlertDialog, AlertDialogContent } from "@courriel/ui/alert-dialog";
import type { Confirm } from "@courriel/ui/alert-dialog";
import { Checkbox } from "@courriel/ui/checkbox";
import { Label } from "@courriel/ui/label";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { Question } from "#/modules/app/confirm-dialog.tsx";
import type { NamedSubscription } from "#/modules/subscriptions/named-subscription.ts";
import type { EndAction } from "#/modules/subscriptions/subscription-ends.ts";

/** What the dialog asks about: ending a subscription, or only moving its mail when `isTrashOnly`. */
export interface Ending {
  readonly isTrashOnly: boolean;
  readonly named: NamedSubscription;
}

interface Answered {
  readonly onEnd: (
    named: NamedSubscription,
    action: EndAction,
    isOnPage: boolean
  ) => void;
}

const TrashQuestion = ({
  named,
  onEnd,
}: Answered & { readonly named: NamedSubscription }) => {
  const { calledBy: name, count, subscription } = named;
  const said = { address: subscription.address, count };

  return (
    <Question
      action={m.subscriptions_trash()}
      description={
        subscription.way === null
          ? m.subscriptions_no_way_description(said)
          : m.subscriptions_trash_description(said)
      }
      isDestructive={false}
      onConfirm={() => {
        onEnd(named, "Trash", false);
      }}
      title={m.subscriptions_trash_title({ name })}
    />
  );
};

type Way = NonNullable<NamedSubscription["subscription"]["way"]>;

const UnsubscribeQuestion = ({
  isTrashing,
  named,
  onEnd,
  onTrashingChange,
  way,
}: Answered & {
  readonly isTrashing: boolean;
  readonly named: NamedSubscription;
  readonly onTrashingChange: (isTrashing: boolean) => void;
  readonly way: Way;
}) => {
  const email = useAccount();
  const boxId = useId();
  const helpId = useId();

  const { calledBy: name, count, subscription } = named;
  const { address } = subscription;

  const descriptions: Readonly<Record<Way["_tag"], () => string>> = {
    Mail: () => m.subscriptions_mail_description({ address, email }),
    OneClick: () => m.subscriptions_request_description({ address }),
    Page: () => m.subscriptions_page_description({ address }),
  };

  const isOnPage = way._tag === "Page";

  const confirm = () => {
    if (!isOnPage) {
      onEnd(named, isTrashing ? "UnsubscribeAndTrash" : "Unsubscribe", false);
    } else if (isTrashing) {
      onEnd(named, "Trash", true);
    }
  };

  return (
    <Question
      action={isOnPage ? m.mail_unsubscribe_page_open() : m.mail_unsubscribe()}
      description={descriptions[way._tag]()}
      href={isOnPage ? way.url : undefined}
      isDestructive={false}
      onConfirm={confirm}
      title={m.mail_unsubscribe_title({ name })}
    >
      <div className="flex items-start gap-3">
        <Checkbox
          aria-describedby={helpId}
          checked={isTrashing}
          id={boxId}
          onCheckedChange={(checked) => {
            onTrashingChange(checked === true);
          }}
        />
        <div className="flex flex-col gap-1.5">
          <Label className="leading-snug" htmlFor={boxId}>
            {m.subscriptions_also_trash({ count })}
          </Label>
          <p className="text-muted-foreground text-sm" id={helpId}>
            {m.subscriptions_also_trash_help()}
          </p>
        </div>
      </div>
    </Question>
  );
};

export const EndDialog = ({
  confirm,
  onEnd,
}: Answered & { readonly confirm: Confirm<Ending> }) => {
  const [keptIn, setKeptIn] = useState<Ending | null>(null);

  return (
    <AlertDialog controller={confirm.controller}>
      <AlertDialogContent<Ending>>
        {({ payload }) => {
          if (payload === undefined) {
            return null;
          }

          const { isTrashOnly, named } = payload;
          const { way } = named.subscription;

          return isTrashOnly || way === null ? (
            <TrashQuestion named={named} onEnd={onEnd} />
          ) : (
            <UnsubscribeQuestion
              isTrashing={keptIn !== payload}
              named={named}
              onEnd={onEnd}
              onTrashingChange={(isTrashing) => {
                setKeptIn(isTrashing ? null : payload);
              }}
              way={way}
            />
          );
        }}
      </AlertDialogContent>
    </AlertDialog>
  );
};
