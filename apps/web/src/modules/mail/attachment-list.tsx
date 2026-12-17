import { RiDownloadLine, RiFileLine, RiImageLine } from "@remixicon/react";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { formatFileSize } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";

import { useAccount } from "#/modules/accounts/account-context.ts";

const addressOf = (
  uid: number,
  part: string,
  query: { readonly account: string; readonly folder: string }
) =>
  `/api/mail/messages/${uid}/attachments/${part}?${new URLSearchParams(query).toString()}`;

export const AttachmentList = ({
  attachments,
  folder,
  uid,
}: Pick<ConversationMessage, "attachments" | "uid"> & {
  readonly folder: string;
}) => {
  const account = useAccount();

  return attachments.length === 0 ? null : (
    <section aria-label={m.mail_attachments()}>
      <ul className="flex flex-wrap gap-2">
        {attachments.map(({ name, part, size, type }) => {
          const Icon = type.startsWith("image/") ? RiImageLine : RiFileLine;

          return (
            <li className="max-w-full" key={part}>
              <a
                aria-label={m.mail_attachment_download({ name })}
                className="hover:bg-row-hover focus-visible:ring-ring/50 group flex max-w-72 items-center gap-2.5 rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-3"
                download={name}
                href={addressOf(uid, part, { account, folder })}
              >
                <Icon
                  aria-hidden
                  className="text-muted-foreground size-4 shrink-0"
                />
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                  {formatFileSize(size)}
                </span>
                <RiDownloadLine
                  aria-hidden
                  className="text-muted-foreground size-4 shrink-0"
                />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
