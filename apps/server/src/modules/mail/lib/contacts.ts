import { Array as Arr, Effect, Order } from "effect";

import type { Connection } from "#/modules/mail/lib/connection.ts";
import { peopleOf } from "#/modules/mail/lib/envelope.ts";
import { latestSent } from "#/modules/mail/lib/sent.ts";

const READ = 500;

const byCount = Order.mapInput(
  Order.flip(Order.Number),
  ({ count }: { readonly count: number }) => count
);

export const listContacts = Effect.fn("listContacts")(function* listContacts(
  connection: Connection
) {
  const sent = yield* latestSent(connection, READ);

  const contacts = new Map<
    string,
    { readonly address: string; readonly count: number; readonly name: string }
  >();

  for (const { address, name } of sent.flatMap(({ bcc, cc, to }) =>
    [to, cc, bcc].flatMap((people) => peopleOf(people))
  )) {
    const key = address.toLowerCase();
    const known = contacts.get(key);

    contacts.set(key, {
      address,
      count: (known?.count ?? 0) + 1,
      name: name || (known?.name ?? ""),
    });
  }

  return Arr.sort(contacts.values(), byCount).map(({ address, name }) => ({
    address,
    name,
  }));
});
