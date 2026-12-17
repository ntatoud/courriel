import type { ReactNode } from "react";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import type { Correspondent } from "@courriel/contracts/mail/correspondent";
import { formatDateTime } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { CopyAddressButton } from "#/modules/mail/copy-address-button.tsx";
import {
  answeredElsewhere,
  distinct,
  keyOf,
  nameBesideAddress,
} from "#/modules/mail/correspondents.ts";

const Detail = ({
  children,
  label,
}: {
  readonly children: ReactNode;
  readonly label: string;
}) => (
  <div className="flex max-sm:flex-col sm:gap-3">
    <dt className="text-muted-foreground w-18 shrink-0 pt-2 leading-4 sm:pb-2">
      {label}
    </dt>
    <dd className="min-w-0 flex-1">{children}</dd>
  </div>
);

const Person = ({ person }: { readonly person: typeof Correspondent.Type }) => {
  const { address } = person;
  const name = nameBesideAddress(person, useAccount());

  return (
    <li className="flex items-start gap-2 py-1 pointer-coarse:py-1.5">
      <span className="min-w-0 py-1 leading-4 wrap-anywhere">
        {name === null ? address : <bdi className="font-medium">{name}</bdi>}
        {name === null || address === "" ? null : (
          <>
            {" "}
            <bdi className="text-muted-foreground">{`<${address}>`}</bdi>
          </>
        )}
      </span>
      {address === "" ? null : <CopyAddressButton address={address} />}
    </li>
  );
};

export const MessageDetails = ({
  message: { bcc, cc, date, from, replyTo, to },
}: {
  readonly message: ConversationMessage;
}) => {
  const groups = [
    { label: m.mail_from(), people: from === null ? [] : [from] },
    { label: m.mail_reply_to(), people: answeredElsewhere(replyTo, from) },
    { label: m.compose_to(), people: to },
    { label: m.compose_cc(), people: cc },
    { label: m.compose_bcc(), people: bcc },
  ].filter(({ people }) => people.length > 0);

  return (
    <dl className="bg-muted/50 max-h-48 overflow-y-auto rounded-xl px-3 py-1 text-xs md:max-h-64">
      {groups.map(({ label, people }) => (
        <Detail key={label} label={label}>
          <ul>
            {distinct(people).map((person) => (
              <Person key={keyOf(person)} person={person} />
            ))}
          </ul>
        </Detail>
      ))}
      {date === null ? null : (
        <Detail label={m.mail_date()}>
          <time className="block py-2 leading-4" dateTime={date.toISOString()}>
            {formatDateTime(date)}
          </time>
        </Detail>
      )}
    </dl>
  );
};
