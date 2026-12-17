import { RiDownloadLine, RiFileLine, RiImageLine } from "@remixicon/react";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { formatFileSize } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { splitImages } from "#/modules/attachments/attached-file.ts";
import { attachmentAddress } from "#/modules/attachments/attachment-address.ts";
import { DownloadLink } from "#/modules/attachments/download-link.tsx";
import { ImageGallery } from "#/modules/attachments/image-gallery.tsx";

export const AttachmentList = ({
  attachments,
  folder,
  uid,
}: Pick<ConversationMessage, "attachments" | "uid"> & {
  readonly folder: string;
}) => {
  const account = useAccount();

  const { images, others } = splitImages(
    attachments.map(({ name, part, size, type }) => ({
      id: part,
      name,
      size,
      source: attachmentAddress({ account, folder, part, uid }),
      type,
    }))
  );

  return attachments.length === 0 ? null : (
    <section aria-label={m.mail_attachments()} className="flex flex-col gap-2">
      <ImageGallery
        renderAction={({ name, source }) => (
          <DownloadLink href={source} name={name} />
        )}
        images={images}
      />
      {others.length === 0 ? null : (
        <ul className="flex flex-wrap gap-2">
          {others.map(({ id, name, size, source, type }) => {
            const Icon = type.startsWith("image/") ? RiImageLine : RiFileLine;

            return (
              <li className="max-w-full" key={id}>
                <a
                  aria-label={m.mail_attachment_download({ name })}
                  className="hover:bg-row-hover focus-visible:ring-ring/50 group flex max-w-72 items-center gap-2.5 rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-3"
                  download={name}
                  href={source}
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
      )}
    </section>
  );
};
