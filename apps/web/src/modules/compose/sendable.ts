import { Number as Num } from "effect";

import type { Correspondent } from "@courriel/contracts/mail/correspondent";
import { m } from "@courriel/i18n/messages";

import type { Draft } from "#/modules/compose/draft.ts";

const ADDRESS = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;".]+$/u;

const MAX_BYTES = 25_000_000;

export const isAddress = ({ address }: typeof Correspondent.Type) =>
  ADDRESS.test(address);

/** Gmail sends 25 MB of files, no more. */
export const tooHeavy = ({ files, forwarded }: Draft) =>
  Num.sumAll(
    [...files.map(({ file }) => file), ...forwarded].map(({ size }) => size)
  ) > MAX_BYTES;

/** Why the message cannot go yet, in words; `null` when it can. */
export const refusalOf = ({ bcc, cc, to }: Draft) => {
  const people = [...to, ...cc, ...bcc];
  const wrong = people.find((person) => !isAddress(person));

  if (people.length === 0) {
    return m.compose_no_recipient();
  }

  return wrong === undefined
    ? null
    : m.compose_wrong_address({ address: wrong.address });
};
