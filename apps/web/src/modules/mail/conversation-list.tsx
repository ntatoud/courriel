import { RiArrowLeftLine, RiRefreshLine, RiSearchLine } from "@remixicon/react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { categoryOf } from "@courriel/contracts/mail/category";
import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";
import { Button, buttonVariants } from "@courriel/ui/button";
import { useSidebar } from "@courriel/ui/sidebar";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { EmptyState } from "#/modules/app/empty-state.tsx";
import { ListResultStates } from "#/modules/app/query-states.tsx";
import { ComposeButton } from "#/modules/compose/compose-button.tsx";
import { ConversationListSkeleton } from "#/modules/mail/conversation-list-skeleton.tsx";
import { ConversationRow } from "#/modules/mail/conversation-row.tsx";
import { byDay, dayName } from "#/modules/mail/day.ts";
import { EmptyTrashButton } from "#/modules/mail/empty-trash-button.tsx";
import { folderIcon, folderName } from "#/modules/mail/folder-look.tsx";
import { FoldersButton } from "#/modules/mail/folders-button.tsx";
import { GroupRow } from "#/modules/mail/group-row.tsx";
import { entriesQuery } from "#/modules/mail/mail-queries.ts";
import type {
  ConversationEntry,
  GroupEntry,
} from "#/modules/mail/mail-queries.ts";
import type { MailSearch } from "#/modules/mail/mail-search.ts";
import { MoreConversations } from "#/modules/mail/more-conversations.tsx";
import { SearchBar } from "#/modules/mail/search-bar.tsx";
import { SelectionBar } from "#/modules/mail/selection-bar.tsx";
import { useTriage } from "#/modules/mail/triage-context.ts";
import { useReadAhead } from "#/modules/mail/use-read-ahead.ts";
import { OfflineBanner } from "#/modules/offline/offline-banner.tsx";
import { useGrouped } from "#/modules/preferences/use-grouped.ts";

const EmptyFolder = ({ folder }: { readonly folder: string }) => (
  <EmptyState
    description={
      folder === "inbox"
        ? m.mail_empty_inbox_description()
        : m.mail_empty_folder_description()
    }
    icon={folderIcon(folder)}
    title={
      folder === "inbox" ? m.mail_empty_inbox_title() : m.mail_empty_title()
    }
  />
);

const NoMatch = () => (
  <EmptyState
    description={m.mail_search_empty_description()}
    icon={<RiSearchLine aria-hidden />}
    title={m.mail_search_empty_title()}
  />
);

const conversationsOf = (
  entries: readonly (ConversationEntry | GroupEntry)[] = []
) => entries.flatMap(({ conversation }) => conversation ?? []);

const readableIds = ({
  data,
  status,
}: {
  readonly data: readonly (ConversationEntry | GroupEntry)[] | undefined;
  readonly status: string;
}) => (status === "success" ? conversationsOf(data).map(({ id }) => id) : []);

const BackToInbox = () => {
  const label = m.mail_go_to({ name: folderName("inbox") });

  return (
    <Link
      aria-label={label}
      className={buttonVariants({ size: "icon", variant: "ghost" })}
      params={{ account: useAccount(), folder: "inbox" }}
      search
      title={label}
      to="/mail/u/$account/$folder"
    >
      <RiArrowLeftLine aria-hidden />
    </Link>
  );
};

const Days = ({
  entries,
  folder,
  now,
  openId,
  onToggle,
  selected,
}: {
  readonly entries: readonly (ConversationEntry | GroupEntry)[];
  readonly folder: string;
  readonly now: Date;
  readonly onToggle: (id: string, isRange: boolean) => void;
  readonly openId: string | null;
  readonly selected: ReadonlySet<string>;
}) => {
  const chosen = conversationsOf(entries).filter(({ id }) => selected.has(id));

  return byDay(entries, now).map(({ day, items }) => (
    <section key={day}>
      <h2 className="text-muted-foreground scroll-edge scroll-edge-fade-2 top-list-chrome sticky z-10 px-4 pt-1.5 pb-2 text-xs font-semibold">
        {dayName(day)}
      </h2>
      <ul>
        {items.map(({ conversation, group }) =>
          conversation === undefined ? (
            <GroupRow group={group} key={group.category} now={now} />
          ) : (
            <ConversationRow
              conversation={conversation}
              folder={folder}
              key={conversation.id}
              isOpen={conversation.id === openId}
              isSelected={selected.has(conversation.id)}
              isSelecting={selected.size > 0}
              now={now}
              onToggle={onToggle}
              targets={selected.has(conversation.id) ? chosen : [conversation]}
            />
          )
        )}
      </ul>
    </section>
  ));
};

const toggled = (selected: ReadonlySet<string>, id: string) =>
  selected.has(id)
    ? [...selected].filter((other) => other !== id)
    : [...selected, id];

const between = (ids: readonly string[], one: string, other: string) => {
  const ends = [ids.indexOf(one), ids.indexOf(other)];

  return ids.slice(Math.min(...ends), Math.max(...ends) + 1);
};

const ListHeader = ({
  canEmpty,
  selection,
  folder,
  isRefreshing,
  onRefresh,
}: {
  readonly canEmpty: boolean;
  readonly selection: readonly ConversationSummary[] | null;
  readonly folder: string;
  readonly isRefreshing: boolean;
  readonly onRefresh: () => Promise<void>;
}) => {
  const isCollapsed = useSidebar().state === "collapsed";

  return (
    <header
      className={`window-drag pl-window-buttons-2 flex h-14 items-center gap-1 pr-2 lg:pl-4 ${isCollapsed ? "lg:ml-window-buttons-collapsed" : ""}`}
    >
      {selection === null ? (
        <>
          <FoldersButton />
          {categoryOf(folder) === null ? null : <BackToInbox />}
          <h1 className="font-heading min-w-0 flex-1 truncate text-lg font-semibold">
            {folderName(folder)}
          </h1>
          <OfflineBanner />
          {canEmpty ? <EmptyTrashButton /> : null}
          <Button
            aria-label={m.mail_refresh()}
            disabled={isRefreshing}
            focusableWhenDisabled
            onClick={onRefresh}
            size="icon"
            variant="ghost"
          >
            <RiRefreshLine
              aria-hidden
              className={isRefreshing ? "motion-safe:animate-spin" : ""}
            />
          </Button>
        </>
      ) : (
        <SelectionBar conversations={selection} />
      )}
    </header>
  );
};

export const ConversationList = ({
  folder,
  openId,
  search,
}: {
  readonly folder: string;
  readonly openId: string | null;
  readonly search: typeof MailSearch.Type;
}) => {
  const account = useAccount();
  const { query: gmailQuery, select, selected } = useTriage();
  const grouped = useGrouped();

  const query = useInfiniteQuery(
    entriesQuery(account, folder, gmailQuery, grouped)
  );

  const isRefreshing = query.isFetching && !query.isFetchingNextPage;

  const canEmpty =
    folder === "trash" &&
    gmailQuery === "" &&
    conversationsOf(query.data).length > 0;

  useReadAhead(folder, readableIds(query));

  const toggle = (id: string, isRange: boolean) => {
    const ids = conversationsOf(query.data).map(
      (conversation) => conversation.id
    );

    const anchor = [...selected].at(-1);

    select(
      isRange && anchor !== undefined
        ? [...selected, ...between(ids, anchor, id)]
        : toggled(selected, id)
    );
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="h-list-chrome scroll-edge absolute inset-x-0 top-0 z-10">
        <ListHeader
          selection={
            selected.size > 0 && query.data !== undefined
              ? conversationsOf(query.data)
              : null
          }
          canEmpty={canEmpty}
          folder={folder}
          isRefreshing={isRefreshing}
          onRefresh={async () => {
            await query.refetch();
          }}
        />
        <SearchBar folder={folder} search={search} />
      </div>
      <section
        key={`${folder} ${gmailQuery}`}
        aria-label={m.mail_conversations()}
        className="pb-safe isolate min-h-0 flex-1 scroll-pt-40 overflow-y-auto overscroll-contain *:[p]:px-4"
      >
        <div aria-hidden className="h-list-chrome" />
        <ListResultStates
          className="flex flex-col *:[p]:px-4 *:[p]:pb-2"
          empty={
            gmailQuery === "" ? <EmptyFolder folder={folder} /> : <NoMatch />
          }
          messages={{
            loadFailed: m.mail_load_failed,
            loading: m.mail_loading,
            refreshFailed: m.mail_refresh_failed,
          }}
          query={query}
          skeleton={<ConversationListSkeleton />}
        >
          {(entries) => (
            <>
              <Days
                entries={entries}
                folder={folder}
                now={new Date(query.dataUpdatedAt)}
                onToggle={toggle}
                openId={openId}
                selected={selected}
              />
              {query.hasNextPage ? (
                <MoreConversations
                  hasFailed={query.isFetchNextPageError}
                  isLoading={query.isFetchingNextPage}
                  onLoad={async () => {
                    await query.fetchNextPage({ cancelRefetch: false });
                  }}
                />
              ) : null}
            </>
          )}
        </ListResultStates>
      </section>
      {selected.size > 0 ? null : (
        <ComposeButton className="bottom-safe-4 absolute right-4 z-20 h-12 px-5 shadow-xl lg:hidden" />
      )}
    </div>
  );
};
