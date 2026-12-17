import { Array as Arr, Effect, Order } from "effect";

import {
  MailNotMoved,
  MailUnreachable,
  SubscriptionNotFound,
  UnsubscribeFailed,
} from "@courriel/contracts/mail/errors";
import { Subscription } from "@courriel/contracts/mail/subscription";
import type { SubscriptionEnd } from "@courriel/contracts/mail/subscription-end";
import { SubscriptionList } from "@courriel/contracts/mail/subscription-list";

import { done, withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { pathOf, wholePathOf } from "#/modules/mail/lib/folders.ts";
import { AT_ONCE, look } from "#/modules/mail/lib/list-mail.ts";
import type { ListMail } from "#/modules/mail/lib/list-mail.ts";
import { leave, shownWay } from "#/modules/mail/lib/unsubscribe.ts";

const PATIENCE = {
  finding: "1 minute",
  leaving: "1 minute",
  moving: "100 seconds",
} as const;

const BY_UID = { uid: true } as const;

const keyOf = ({ address, list }: Pick<ListMail, "address" | "list">) =>
  JSON.stringify([address, list]);

const byDate = Order.mapInput(
  Order.Number,
  ({ date }: ListMail) => date?.getTime() ?? 0
);

const newestOf = (mail: Arr.NonEmptyReadonlyArray<ListMail>) =>
  Arr.max(mail, byDate);

const byCount = Order.combine(
  Order.mapInput(Order.flip(Order.Number), ({ count }: Subscription) => count),
  Order.mapInput(
    Order.flip(Order.Number),
    ({ date }: Subscription) => date?.getTime() ?? 0
  )
);

/** The subscriptions of the account, or of one `sender`, over a connection of its own: it may read every message. */
export const listSubscriptions = Effect.fn("listSubscriptions")(
  function* listSubscriptions(
    connection: Connection,
    { sender }: { readonly sender?: string }
  ) {
    const path = yield* wholePathOf(connection, "all");
    const { mail, since } = yield* look(connection, path, sender);

    const subscriptions = Object.values(Arr.groupBy(mail, keyOf)).map(
      (each) => {
        const { address, date, list, name, way } = newestOf(each);

        return Subscription.make({
          address,
          count: each.length,
          date,
          list,
          name,
          way: shownWay(way),
        });
      }
    );

    return SubscriptionList.make({
      inboxOnly: connection.paths.all === undefined,
      since,
      subscriptions: Arr.sort(
        sender === undefined
          ? subscriptions
          : subscriptions.filter(
              ({ address }) => address === sender.toLowerCase()
            ),
        byCount
      ),
    });
  }
);

const mailOf = Effect.fnUntraced(function* mailOf(
  connection: Connection,
  path: string,
  wanted: Pick<ListMail, "address" | "list">
) {
  const { mail, since } = yield* look(connection, path, wanted.address);

  if (since !== null) {
    return yield* Effect.fail(MailUnreachable.make({}));
  }

  const found = mail.filter((each) => keyOf(each) === keyOf(wanted));

  return Arr.isReadonlyArrayNonEmpty(found)
    ? found
    : yield* Effect.fail(SubscriptionNotFound.make({}));
});

const moveAll = (
  { client }: Connection,
  path: string,
  { trash, uids }: { readonly trash: string; readonly uids: readonly number[] }
) =>
  Effect.forEach(
    Arr.chunksOf(uids, AT_ONCE),
    (chunk) =>
      withMailbox(client, path, async () => {
        done(await client.messageMove(chunk.join(","), trash, BY_UID));
      }),
    { discard: true }
  );

/**
 * Unsubscribes, then moves the messages to the trash, as far as `action` says. The messages and the way out are found
 * again here: what asks names the subscription alone.
 */
export const endSubscription = Effect.fn("endSubscription")(
  function* endSubscription(
    connection: Connection,
    {
      action,
      address,
      list,
      ...account
    }: typeof SubscriptionEnd.Type & Parameters<typeof leave>[2]
  ) {
    const path = yield* wholePathOf(connection, "all");

    const trash =
      action === "Unsubscribe" ? null : yield* pathOf(connection, "trash");

    const mail = yield* mailOf(connection, path, { address, list }).pipe(
      Effect.timeoutOrElse({
        duration: PATIENCE.finding,
        orElse: () => Effect.fail(MailUnreachable.make({})),
      })
    );

    if (action !== "Trash") {
      yield* leave(connection, newestOf(mail).way, account).pipe(
        Effect.timeoutOrElse({
          duration: PATIENCE.leaving,
          orElse: () => Effect.fail(UnsubscribeFailed.make({})),
        })
      );
    }

    if (trash === null) {
      return { moved: 0 };
    }

    yield* moveAll(connection, path, {
      trash,
      uids: mail.map(({ uid }) => uid),
    }).pipe(
      Effect.timeout(PATIENCE.moving),
      Effect.mapError(() => MailNotMoved.make({}))
    );

    return { moved: mail.length };
  }
);
