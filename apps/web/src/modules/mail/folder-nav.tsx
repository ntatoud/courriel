import { RiKeyboardLine, RiSettings3Line } from "@remixicon/react";
import { Link } from "@tanstack/react-router";

import { Logo } from "@courriel/brand/logo";
import type { Folder } from "@courriel/contracts/mail/folder";
import { m } from "@courriel/i18n/messages";
import { Button, buttonVariants } from "@courriel/ui/button";
import { Skeleton } from "@courriel/ui/skeleton";

import { QueryStates } from "#/modules/app/query-states.tsx";
import { ComposeButton } from "#/modules/compose/compose-button.tsx";
import { FolderLink } from "#/modules/mail/folder-link.tsx";
import { foldersQuery } from "#/modules/mail/mail-queries.ts";

const ROWS = ["one", "two", "three", "four", "five", "six"] as const;

const FoldersSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col gap-2 px-3">
    {ROWS.map((row) => (
      <Skeleton className="h-7" key={row} />
    ))}
  </div>
);

const Folders = ({
  folders,
  onNavigate,
}: {
  readonly folders: readonly Folder[];
  readonly onNavigate: (() => void) | undefined;
}) => {
  const labels = folders.filter(({ role }) => role === null);

  return (
    <>
      <ul className="flex flex-col">
        {folders.map((folder) =>
          folder.role === null ? null : (
            <li key={folder.id}>
              <FolderLink folder={folder} onNavigate={onNavigate} />
            </li>
          )
        )}
      </ul>
      {labels.length === 0 ? null : (
        <section className="mt-6 flex flex-col">
          <h2 className="text-muted-foreground px-3 pb-1 text-xs font-medium">
            {m.mail_labels()}
          </h2>
          <ul className="flex flex-col">
            {labels.map((folder) => (
              <li key={folder.id}>
                <FolderLink folder={folder} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
};

export const FolderNav = ({
  email,
  onHelp,
  onNavigate,
}: {
  readonly email: string;
  readonly onHelp: () => void;
  readonly onNavigate?: () => void;
}) => (
  <>
    <div className="flex h-14 shrink-0 items-center px-5">
      <Logo className="text-xl" label={m.common_app_name()} />
    </div>
    <div className="px-3 pb-3">
      <ComposeButton className="w-full" onCompose={onNavigate} />
    </div>
    <nav
      aria-label={m.mail_folders()}
      className="min-h-0 flex-1 overflow-y-auto px-2 pb-4"
    >
      <QueryStates
        messages={{
          loadFailed: m.mail_folders_failed,
          loading: m.mail_folders_loading,
        }}
        options={foldersQuery()}
        skeleton={<FoldersSkeleton />}
      >
        {(folders) => <Folders folders={folders} onNavigate={onNavigate} />}
      </QueryStates>
    </nav>
    <div className="pb-safe-2 flex shrink-0 items-center gap-2 border-t pt-2 pr-2 pl-5">
      <p
        className="text-muted-foreground min-w-0 flex-1 truncate text-xs"
        title={email}
      >
        {email}
      </p>
      <Button
        aria-label={m.mail_shortcuts()}
        className="pointer-coarse:hidden"
        onClick={onHelp}
        size="icon"
        variant="ghost"
      >
        <RiKeyboardLine aria-hidden />
      </Button>
      <Link
        aria-label={m.settings_title()}
        className={buttonVariants({ size: "icon", variant: "ghost" })}
        to="/settings"
      >
        <RiSettings3Line aria-hidden />
      </Link>
    </div>
  </>
);
