import type { Correspondent } from "@courriel/contracts/mail/correspondent";
import { m } from "@courriel/i18n/messages";

type Person = typeof Correspondent.Type;

export const isSame = (one: string, other: string) =>
  one.toLowerCase() === other.toLowerCase();

/** The name someone goes by in full: the User is "me", a sender without a name their address. */
export const fullName = (person: Person | null, email: string) => {
  if (person === null) {
    return m.mail_unknown_sender();
  }

  if (isSame(person.address, email)) {
    return m.mail_me();
  }

  return person.name === "" ? person.address : person.name;
};

/** What to write before someone's address: nothing when it is all there is to call them by. */
export const nameBesideAddress = (person: Person, email: string) => {
  const name = fullName(person, email);

  return isSame(name, person.address) ? null : name;
};

export const answeredElsewhere = (
  replyTo: readonly Person[],
  from: Person | null
) =>
  replyTo.some(({ address }) => !isSame(address, from?.address ?? ""))
    ? replyTo
    : [];

const FIRST_WORD = /^[^\s,@]+/u;

const shortName = (person: Person, email: string) => {
  const name = fullName(person, email);

  return FIRST_WORD.exec(name)?.[0] ?? name;
};

/** Who someone is, whatever the case of their address: their name when they have none, as a group of undisclosed recipients. */
export const keyOf = ({ address, name }: Person) =>
  (address || name).toLowerCase();

/** Each of `people` once, without those whose key is in `left`. */
export const distinct = (
  people: readonly Person[],
  left: readonly string[] = []
) => {
  const seen = new Set(left);

  return people.filter((person) => {
    const key = keyOf(person);
    const isNew = !seen.has(key);
    seen.add(key);

    return isNew;
  });
};

/** Each of `people` once, in full when alone, by their first name with others. */
export const namesOf = (people: readonly Person[], email: string) => {
  const each = distinct(people);
  const [only] = each;

  if (only === undefined) {
    return m.mail_unknown_sender();
  }

  return each.length === 1
    ? fullName(only, email)
    : each.map((person) => shortName(person, email)).join(", ");
};

export const initialOf = (person: Person | null) =>
  `${person?.name ?? ""}${person?.address ?? ""}?`.slice(0, 1).toUpperCase();
