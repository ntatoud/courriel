import { RiAttachment2, RiCloseLine } from "@remixicon/react";

import { formatFileSize } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import type { Draft } from "#/modules/compose/draft.ts";

const AttachedFile = ({
  name,
  onRemove,
  size,
}: {
  readonly name: string;
  readonly onRemove: () => void;
  readonly size: number;
}) => (
  <li className="flex max-w-full items-center gap-2 rounded-md border py-1 pr-1 pl-3 text-sm">
    <RiAttachment2
      aria-hidden
      className="text-muted-foreground size-4 shrink-0"
    />
    <span className="min-w-0 truncate">{name}</span>
    <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
      {formatFileSize(size)}
    </span>
    <Button
      aria-label={m.compose_remove({ name })}
      onClick={onRemove}
      size="icon-xs"
      variant="ghost"
    >
      <RiCloseLine aria-hidden />
    </Button>
  </li>
);

export const AttachedFiles = ({
  draft: { files, forwarded },
  onChange,
}: {
  readonly draft: Draft;
  readonly onChange: (changes: Partial<Draft>) => void;
}) =>
  files.length + forwarded.length === 0 ? null : (
    <ul aria-label={m.mail_attachments()} className="flex flex-wrap gap-2">
      {forwarded.map(({ name, part, size, uid }) => (
        <AttachedFile
          key={`${uid} ${part}`}
          name={name}
          onRemove={() => {
            onChange({
              forwarded: forwarded.filter(
                (other) => other.part !== part || other.uid !== uid
              ),
            });
          }}
          size={size}
        />
      ))}
      {files.map(({ file, id }) => (
        <AttachedFile
          key={id}
          name={file.name}
          onRemove={() => {
            onChange({ files: files.filter((other) => other.id !== id) });
          }}
          size={file.size}
        />
      ))}
    </ul>
  );
