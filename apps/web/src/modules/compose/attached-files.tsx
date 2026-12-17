import { RiAttachment2, RiCloseLine } from "@remixicon/react";

import { formatFileSize } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { splitImages } from "#/modules/attachments/attached-file.ts";
import { attachmentAddress } from "#/modules/attachments/attachment-address.ts";
import { ImageGallery } from "#/modules/attachments/image-gallery.tsx";
import type { Draft } from "#/modules/compose/draft.ts";

const RemoveButton = ({
  name,
  onRemove,
}: {
  readonly name: string;
  readonly onRemove: () => void;
}) => (
  <Button
    aria-label={m.compose_remove({ name })}
    onClick={onRemove}
    size="icon-xs"
    variant="ghost"
  >
    <RiCloseLine aria-hidden />
  </Button>
);

export const AttachedFiles = ({
  draft: { account, files, forwarded },
  onChange,
}: {
  readonly draft: Draft;
  readonly onChange: (changes: Partial<Draft>) => void;
}) => {
  const carried = forwarded.map((file) => ({
    id: `${file.uid} ${file.part}`,
    name: file.name,
    onRemove: () => {
      onChange({ forwarded: forwarded.filter((other) => other !== file) });
    },
    size: file.size,
    source: attachmentAddress({ account, ...file }),
    type: file.type,
  }));

  const added = files.map(({ file, id }) => ({
    id,
    name: file.name,
    onRemove: () => {
      onChange({ files: files.filter((other) => other.id !== id) });
    },
    size: file.size,
    source: file,
    type: file.type,
  }));

  const { images, others } = splitImages([...carried, ...added]);

  return files.length + forwarded.length === 0 ? null : (
    <section aria-label={m.mail_attachments()} className="flex flex-col gap-2">
      <ImageGallery
        renderAction={({ name, onRemove }) => (
          <RemoveButton name={name} onRemove={onRemove} />
        )}
        images={images}
      />
      {others.length === 0 ? null : (
        <ul className="flex flex-wrap gap-2">
          {others.map(({ id, name, onRemove, size }) => (
            <li
              className="flex max-w-full items-center gap-2 rounded-md border py-1 pr-1 pl-3 text-sm"
              key={id}
            >
              <RiAttachment2
                aria-hidden
                className="text-muted-foreground size-4 shrink-0"
              />
              <span className="min-w-0 truncate">{name}</span>
              <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                {formatFileSize(size)}
              </span>
              <RemoveButton name={name} onRemove={onRemove} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
