import type { Correspondent } from "@courriel/contracts/mail/correspondent";

type Person = typeof Correspondent.Type;

const NAMED = /^\s*"?(?<name>[^"<]*?)"?\s*<(?<address>[^<>]+)>\s*$/u;

const SEPARATOR = /[,;\n](?=(?:[^"]*"[^"]*")*[^"]*$)/u;

const personOf = (written: string) => {
  const { address = written, name = "" } = NAMED.exec(written)?.groups ?? {};

  return { address: address.trim(), name } satisfies Person;
};

/** The people someone typed or pasted: `Grace Hopper <grace@example.com>, ada@example.com`. */
export const peopleIn = (text: string) =>
  text
    .split(SEPARATOR)
    .flatMap((written) => (written.trim() === "" ? [] : [personOf(written)]));

/** Whether what was typed so far ends a recipient. */
export const endsRecipient = (text: string) =>
  SEPARATOR.test(text) || /\S+@\S+\.\S+\s$/u.test(text);

const isIn = ({ address, name }: Person, words: readonly string[]) => {
  const text = `${name} ${address}`.toLowerCase();

  return words.every((word) => text.includes(word));
};

const SUGGESTED = 6;

/** The contacts that match `query`, without those already among `people`. */
export const suggestionsFor = (
  contacts: readonly Person[],
  query: string,
  people: readonly Person[]
) => {
  const words = query.toLowerCase().split(/\s+/u);
  const chosen = new Set(people.map(({ address }) => address.toLowerCase()));

  return contacts
    .filter(
      (person) =>
        !chosen.has(person.address.toLowerCase()) && isIn(person, words)
    )
    .slice(0, SUGGESTED);
};
