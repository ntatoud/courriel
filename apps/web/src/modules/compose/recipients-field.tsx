import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import type { ReactNode } from "react";

import type { Correspondent } from "@courriel/contracts/mail/correspondent";
import { m } from "@courriel/i18n/messages";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
} from "@courriel/ui/combobox";

import { api } from "#/lib/api.ts";
import {
  endsRecipient,
  peopleIn,
  suggestionsFor,
} from "#/modules/compose/recipients.ts";
import { isAddress } from "#/modules/compose/sendable.ts";
import { retryRead } from "#/modules/mail/retry-read.ts";

type Person = typeof Correspondent.Type;

const addressOf = ({ address }: Person) => address;
const nameOf = ({ address, name }: Person) => name || address;

export const RecipientsField = ({
  aside,
  hasFocus = false,
  label,
  onChange,
  people,
}: {
  readonly aside?: ReactNode;
  readonly hasFocus?: boolean;
  readonly label: string;
  readonly onChange: (people: readonly Person[]) => void;
  readonly people: readonly Person[];
}) => {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const input = useId();

  const { data: contacts = [] } = useQuery(
    api.mail.contacts.queryOptions({ retry: retryRead, staleTime: Infinity })
  );

  const suggestions =
    query.trim() === "" ? [] : suggestionsFor(contacts, query.trim(), people);

  const add = (text: string) => {
    const added = peopleIn(text);
    setQuery("");

    if (added.length > 0) {
      onChange([...people, ...added]);
    }
  };

  return (
    <div className="flex min-h-11 items-start gap-2 border-b py-2">
      <label
        className="text-muted-foreground w-10 shrink-0 leading-7"
        htmlFor={input}
      >
        {label}
      </label>
      <Combobox<Person, true>
        autoHighlight
        filter={false}
        itemToLabel={nameOf}
        itemToValue={addressOf}
        multiple
        onOpenChange={setIsOpen}
        onQueryChange={(text, { composing, reason }) => {
          // WARNING: the list clears the text when it closes, as it does once nothing matches what is typed.
          if (reason !== "input-change") {
            return;
          }

          if (!composing && endsRecipient(text)) {
            add(text);
          } else {
            setQuery(text);
          }
        }}
        onValueChange={(chosen) => {
          setQuery("");
          onChange(chosen);
        }}
        open={isOpen}
        query={query}
        value={[...people]}
      >
        <ComboboxChips className="flex-1">
          {people.map((person) => (
            <ComboboxChip
              invalid={!isAddress(person)}
              key={person.address}
              removeLabel={m.compose_remove({ name: nameOf(person) })}
              title={person.address}
              value={person}
            >
              {nameOf(person)}
            </ComboboxChip>
          ))}
          <ComboboxChipsInput
            autoFocus={hasFocus}
            autoCapitalize="none"
            autoComplete="off"
            id={input}
            inputMode="email"
            onBlur={() => {
              add(query);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && suggestions.length === 0) {
                event.preventDefault();
                add(query);
              }
            }}
          />
        </ComboboxChips>
        <ComboboxContent className={suggestions.length === 0 ? "hidden" : ""}>
          <ComboboxList>
            {suggestions.map((person) => (
              <ComboboxItem<Person>
                key={person.address}
                label={nameOf(person)}
                value={person}
              >
                <span className="min-w-0">
                  <span className="block truncate">{nameOf(person)}</span>
                  {person.name === "" ? null : (
                    <span className="text-muted-foreground block truncate text-xs font-normal">
                      {person.address}
                    </span>
                  )}
                </span>
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {aside}
    </div>
  );
};
