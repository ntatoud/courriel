import { AccountsStates } from "#/modules/accounts/accounts-states.tsx";
import { ToMailbox } from "#/modules/accounts/to-mailbox.tsx";
import type { MailSearch } from "#/modules/mail/mail-search.ts";

/** A link from before the account was in it opens on the last account used. */
export const LastMailbox = ({
  conversation,
  folder,
  search,
}: {
  readonly conversation?: string;
  readonly folder: string;
  readonly search: typeof MailSearch.Type;
}) => (
  <AccountsStates>
    {(accounts) => (
      <ToMailbox
        accounts={accounts}
        conversation={conversation}
        folder={folder}
        search={search}
      />
    )}
  </AccountsStates>
);
