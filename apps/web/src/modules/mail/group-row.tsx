import { RiArchiveLine, RiMailOpenLine } from "@remixicon/react";
import { Link } from "@tanstack/react-router";
import { useTransition } from "react";
import type { ReactElement } from "react";

import { categoryFolder } from "@courriel/contracts/mail/category";
import type { ConversationGroup } from "@courriel/contracts/mail/conversation-group";
import { formatMoment } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import { Badge } from "@courriel/ui/badge";
import { Button } from "@courriel/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@courriel/ui/tooltip";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { namesOf } from "#/modules/mail/correspondents.ts";
import { folderIcon, folderName } from "#/modules/mail/folder-look.tsx";
import type { GroupAct } from "#/modules/mail/mail-act.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";

const GroupButton = ({
  act,
  group: { category },
  icon,
  isOffered = true,
  label,
}: {
  readonly act: GroupAct;
  readonly group: ConversationGroup;
  readonly icon: ReactElement;
  readonly isOffered?: boolean;
  readonly label: string;
}) => {
  const { clearGroup, isOffline } = useTriage();
  const [isPending, start] = useTransition();

  return (
    <Tooltip type="label">
      <TooltipTrigger
        render={
          <Button
            disabled={isOffline || isPending || !isOffered}
            focusableWhenDisabled
            onClick={() => {
              start(async () => {
                await clearGroup(category, act);
              });
            }}
            size="icon"
            variant="ghost"
          />
        }
      >
        {icon}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
};

/** What a category holds in the inbox, in one row: it opens as a folder, and is cleared from here. */
export const GroupRow = ({
  group,
  now,
}: {
  readonly group: ConversationGroup;
  readonly now: Date;
}) => {
  const account = useAccount();
  const { category, date, senders, unread } = group;
  const folder = categoryFolder(category);
  const name = folderName(folder);

  return (
    <li className="contain-row row-separator relative px-2 py-px">
      <div className="hover:bg-row-hover flex items-center gap-1 rounded-xl">
        <Link
          className={`focus-visible:ring-ring/50 relative flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl py-2.5 pl-7 text-sm outline-none focus-visible:ring-3 focus-visible:ring-inset ${unread > 0 ? "font-semibold" : ""}`}
          params={{ account, folder }}
          search
          to="/mail/u/$account/$folder"
        >
          <span className="text-muted-foreground absolute top-3 left-1 *:[svg]:size-4">
            {folderIcon(folder)}
          </span>
          <span className="flex items-center gap-2">
            <span className="truncate">{name}</span>
            {unread > 0 ? (
              <Badge variant="secondary">
                {m.mail_unread_count({ count: unread })}
              </Badge>
            ) : null}
            {date === null ? null : (
              <time
                className="text-muted-foreground ml-auto shrink-0 text-xs font-normal tabular-nums"
                dateTime={date.toISOString()}
              >
                {formatMoment(date, now)}
              </time>
            )}
          </span>
          <span className="text-muted-foreground truncate font-normal">
            {namesOf(senders, account)}
          </span>
        </Link>
        <GroupButton
          act="read"
          group={group}
          icon={<RiMailOpenLine aria-hidden />}
          isOffered={unread > 0}
          label={m.mail_group_read({ name })}
        />
        <GroupButton
          act="archive"
          group={group}
          icon={<RiArchiveLine aria-hidden />}
          label={m.mail_group_archive({ name })}
        />
      </div>
    </li>
  );
};
