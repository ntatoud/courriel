import { useHotkey } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import { useRef } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { SearchInput } from "@courriel/ui/search-input";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { folderName } from "#/modules/mail/folder-look.tsx";
import { isApart } from "#/modules/mail/mail-act.ts";
import { FILTERS } from "#/modules/mail/mail-search.ts";
import type { Filter, MailSearch } from "#/modules/mail/mail-search.ts";
import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

const FILTER_NAMES: Readonly<Record<Filter, () => string>> = {
  attachments: m.mail_filter_attachments,
  starred: m.mail_filter_starred,
  unread: m.mail_filter_unread,
};

const Chip = ({
  isOn,
  label,
  onToggle,
}: {
  readonly isOn: boolean;
  readonly label: string;
  readonly onToggle: () => void;
}) => (
  <Button
    aria-pressed={isOn}
    className="max-w-48 min-w-0 pointer-coarse:h-8"
    onClick={onToggle}
    size="xs"
    variant={isOn ? "default" : "outline"}
  >
    <span className="truncate">{label}</span>
  </Button>
);

/** A search leaves the folder for all the mail, as in Gmail: what one looks for is mostly archived. */
export const SearchBar = ({
  folder,
  search,
}: {
  readonly folder: string;
  readonly search: typeof MailSearch.Type;
}) => {
  const account = useAccount();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const { from, only = [], search: text = "" } = search;

  useHotkey(appHotkeys["mail.search"], () => {
    input.current?.focus();
    input.current?.select();
  });

  const go = (to: string, next: typeof MailSearch.Type) => {
    void navigate({
      params: { account, folder: to },
      replace: text !== "",
      search: next,
      to: "/mail/u/$account/$folder",
    });
  };

  const find = (sought: string) => {
    if (sought === "") {
      go(from ?? folder, only.length > 0 ? { only } : {});
    } else if (text !== "" || folder === "all" || isApart(folder)) {
      go(folder, { ...search, search: sought });
    } else {
      go("all", { ...search, from: folder, search: sought });
    }
  };

  const toggle = (filter: Filter) => {
    const { only: _, ...rest } = search;

    const next = only.includes(filter)
      ? only.filter((other) => other !== filter)
      : [...only, filter];

    go(folder, next.length > 0 ? { ...rest, only: next } : rest);
  };

  return (
    <search className="flex flex-col gap-2 px-2">
      <SearchInput
        aria-label={m.mail_search()}
        defaultValue={text}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.currentTarget.blur();
          }
        }}
        onSearch={find}
        placeholder={m.mail_search()}
        ref={input}
      />
      <fieldset
        aria-label={m.mail_filters()}
        className="-mx-2 -my-2 flex min-w-0 scrollbar-none gap-1.5 overflow-x-auto px-2 py-2"
      >
        {FILTERS.map((filter) => (
          <Chip
            isOn={only.includes(filter)}
            key={filter}
            label={FILTER_NAMES[filter]()}
            onToggle={() => {
              toggle(filter);
            }}
          />
        ))}
        {text === "" || from === undefined ? null : (
          <Chip
            isOn={folder === from}
            label={m.mail_filter_within({ name: folderName(from) })}
            onToggle={() => {
              go(folder === from ? "all" : from, search);
            }}
          />
        )}
      </fieldset>
    </search>
  );
};
