import { Link } from "@tanstack/react-router";

import type { Folder } from "@courriel/contracts/mail/folder";
import { m } from "@courriel/i18n/messages";

import { folderIcon, folderName } from "#/modules/mail/folder-look.tsx";

const NESTED = ["pl-3", "pl-7", "pl-11"] as const;

const DRAFTS_AND_SPAM = new Set(["drafts", "spam"]);

const UNCOUNTED = new Set(["all", "important", "sent", "starred", "trash"]);

const countOf = ({ id, total, unread }: Folder) => {
  if (UNCOUNTED.has(id)) {
    return 0;
  }

  return DRAFTS_AND_SPAM.has(id) ? total : unread;
};

/** A folder with what is left to do in it: its unread messages, or every draft. A nested label stands under its parent. */
export const FolderLink = ({
  folder,
  onNavigate,
}: {
  readonly folder: Folder;
  readonly onNavigate: (() => void) | undefined;
}) => {
  const path = folderName(folder.id).split("/");
  const depth = Math.min(path.length, NESTED.length) - 1;
  const count = countOf(folder);

  const said = DRAFTS_AND_SPAM.has(folder.id)
    ? m.mail_total_count({ count })
    : m.mail_unread_count({ count });

  return (
    <Link
      className={`hover:bg-row-hover focus-visible:ring-ring/50 data-[status=active]:bg-accent data-[status=active]:text-accent-foreground text-muted-foreground flex h-8 items-center gap-2.5 rounded-md text-sm outline-none select-none focus-visible:ring-3 pointer-coarse:h-11 ${NESTED[depth] ?? ""} ${folder.role === null ? "pr-3 pointer-coarse:pr-12" : "pr-3"}`}
      onClick={onNavigate}
      params={{ folder: folder.id }}
      to="/mail/$folder"
    >
      <span className="shrink-0 *:size-4">{folderIcon(folder.id)}</span>
      <span
        className={`min-w-0 flex-1 truncate ${count > 0 ? "text-foreground font-medium" : ""}`}
        title={folderName(folder.id)}
      >
        {path.at(-1)}
      </span>
      {count === 0 ? null : (
        <span className="text-xs tabular-nums pointer-fine:group-focus-within/label:opacity-0 pointer-fine:group-hover/label:opacity-0">
          <span aria-hidden>{count}</span>
          <span className="sr-only">{said}</span>
        </span>
      )}
    </Link>
  );
};
