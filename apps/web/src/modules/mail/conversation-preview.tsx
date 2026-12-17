import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";
import { Skeleton } from "@courriel/ui/skeleton";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { fullName } from "#/modules/mail/correspondents.ts";
import { LabelBadge } from "#/modules/mail/label-badge.tsx";

/** A conversation as its list told of it, while its messages load: what the User clicked shows at once. */
export const ConversationPreview = ({
  summary,
}: {
  readonly summary: ConversationSummary;
}) => {
  const account = useAccount();
  const { folders, senders, snippet, subject } = summary;

  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="font-heading text-2xl font-semibold text-balance break-words">
          {subject || m.mail_no_subject()}
        </p>
        {folders.map((id) => (
          <LabelBadge id={id} key={id} />
        ))}
      </div>
      <div className="bg-card flex flex-col gap-3 overflow-hidden rounded-2xl border px-4 py-3">
        <div className="flex items-center gap-3 text-sm">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <span className="min-w-0 truncate font-medium">
            {fullName(senders.at(-1) ?? null, account)}
          </span>
        </div>
        <p className="text-sm break-words">{snippet}</p>
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
    </div>
  );
};
