import type { Query, QueryClient, QueryKey } from "@tanstack/react-query";
import { Array as Arr, Effect, Option, Order, Schema } from "effect";

import { Conversation } from "@courriel/contracts/mail/conversation";
import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import { Folder } from "@courriel/contracts/mail/folder";

const DATABASE = "courriel-mail";

const STORE = "answers";

const KEPT_MS = 604_800_000;

const MOST_CONVERSATIONS = 300;

const LONGEST_BODIES = 1_000_000;

const WRITE_AFTER_MS = 1000;

const LONGEST_WAIT = "400 millis";

const KINDS = ["accounts", "conversation", "conversations", "folders"] as const;

type Kind = (typeof KINDS)[number];

const Pages = Schema.Struct({
  pageParams: Schema.Array(Schema.NullOr(Schema.Number)),
  pages: Schema.Array(ConversationList),
});

const Accounts = Schema.Array(Schema.Struct({ email: Schema.String }));

const Folders = Schema.Array(Folder);

const Key = Schema.Tuple([
  Schema.Tuple([Schema.Literal("mail"), Schema.Literals(KINDS)]),
  Schema.Struct({
    input: Schema.optionalKey(
      Schema.Struct({
        query: Schema.optionalKey(
          Schema.Struct({
            account: Schema.optionalKey(Schema.String),
            background: Schema.optionalKey(Schema.Unknown),
            search: Schema.optionalKey(Schema.Unknown),
          })
        ),
      })
    ),
    type: Schema.Literal("query"),
  }),
]);

const KeptAnswer = Schema.Struct({
  account: Schema.NullOr(Schema.String),
  at: Schema.Number,
  data: Schema.Unknown,
  hash: Schema.String,
  key: Schema.Array(Schema.Unknown),
  kind: Schema.Literals(KINDS),
});

const keptOf = (queryKey: QueryKey) =>
  Option.flatMap(
    Schema.decodeUnknownOption(Key)(queryKey),
    ([[, kind], { input }]) => {
      const { account = null, background, search } = input?.query ?? {};

      return background === undefined && search === undefined
        ? Option.some({ account, kind })
        : Option.none();
    }
  );

const bodiesOf = ({ messages }: Conversation) => {
  let length = 0;

  for (const { html, text } of messages) {
    length += (html?.length ?? 0) + (text?.length ?? 0);
  }

  return length;
};

const encoded = (kind: Kind, { state }: Query) =>
  Effect.gen(function* encode() {
    if (kind === "accounts") {
      return yield* Schema.encodeUnknownEffect(Accounts)(state.data);
    }

    if (kind === "folders") {
      return yield* Schema.encodeUnknownEffect(Folders)(state.data);
    }

    if (kind === "conversations") {
      const { pageParams, pages } = yield* Schema.decodeUnknownEffect(
        Schema.toType(Pages)
      )(state.data);

      return yield* Schema.encodeEffect(Pages)({
        pageParams: pageParams.slice(0, 1),
        pages: pages.slice(0, 1),
      });
    }

    const conversation = yield* Schema.decodeUnknownEffect(
      Schema.toType(Conversation)
    )(state.data);

    return bodiesOf(conversation) > LONGEST_BODIES
      ? null
      : yield* Schema.encodeEffect(Conversation)(conversation);
  });

const decoded = ({ data, kind }: typeof KeptAnswer.Type) => {
  if (kind === "accounts") {
    return Option.getOrUndefined(Schema.decodeUnknownOption(Accounts)(data));
  }

  if (kind === "folders") {
    return Option.getOrUndefined(Schema.decodeUnknownOption(Folders)(data));
  }

  return kind === "conversations"
    ? Option.getOrUndefined(Schema.decodeUnknownOption(Pages)(data))
    : Option.getOrUndefined(Schema.decodeUnknownOption(Conversation)(data));
};

const answerOf = <Answer>(request: IDBRequest<Answer>) =>
  Effect.callback<Answer, DOMException | null>((resume) => {
    request.addEventListener("success", () => {
      resume(Effect.succeed(request.result));
    });
    request.addEventListener("error", () => {
      resume(Effect.fail(request.error));
    });
  });

const open = (name: string) =>
  Effect.callback<IDBDatabase, DOMException | null>((resume) => {
    const opening = indexedDB.open(name, 1);

    opening.addEventListener("upgradeneeded", () => {
      opening.result.createObjectStore(STORE, { keyPath: "hash" });
    });
    opening.addEventListener("success", () => {
      resume(Effect.succeed(opening.result));
    });
    opening.addEventListener("error", () => {
      resume(Effect.fail(opening.error));
    });
  });

const storeOf = (database: IDBDatabase) =>
  database.transaction(STORE, "readwrite").objectStore(STORE);

const newestFirst = Order.flip(
  Order.mapInput(Order.Number, (entry: typeof KeptAnswer.Type) => entry.at)
);

const sorted = (entries: readonly (typeof KeptAnswer.Type)[], now: number) => {
  const recent = Arr.sort(
    entries.filter(({ at }) => now - at < KEPT_MS),
    newestFirst
  );

  const conversations = recent
    .filter(({ kind }) => kind === "conversation")
    .slice(0, MOST_CONVERSATIONS);

  const kept = new Set([
    ...recent.filter(({ kind }) => kind !== "conversation"),
    ...conversations,
  ]);

  return {
    dropped: entries.filter((entry) => !kept.has(entry)),
    kept: [...kept],
  };
};

const restore = (database: IDBDatabase, queryClient: QueryClient) =>
  Effect.gen(function* restoreAll() {
    const found = yield* answerOf(storeOf(database).getAll());

    const entries = found.flatMap((each) =>
      Option.toArray(Schema.decodeUnknownOption(KeptAnswer)(each))
    );

    const { dropped, kept } = sorted(entries, Date.now());
    const store = storeOf(database);

    for (const { hash } of dropped) {
      store.delete(hash);
    }

    for (const entry of kept) {
      const { at, hash, key } = entry;
      const answer = decoded(entry);

      if (answer === undefined) {
        store.delete(hash);
      } else if (queryClient.getQueryData(key) === undefined) {
        queryClient.setQueryData(key, answer, { updatedAt: at });
      }
    }
  });

const forgetOthers = (database: IDBDatabase, emails: ReadonlySet<string>) => {
  const cursor = storeOf(database).openCursor();

  cursor.addEventListener("success", () => {
    const at = cursor.result;

    if (at === null) {
      return;
    }

    const entry = Schema.decodeUnknownOption(KeptAnswer)(at.value);

    if (
      Option.isNone(entry) ||
      (entry.value.account !== null && !emails.has(entry.value.account))
    ) {
      at.delete();
    }

    at.continue();
  });
};

const write = (database: IDBDatabase, queries: readonly Query[]) =>
  Effect.gen(function* writeAll() {
    const entries: (typeof KeptAnswer.Type)[] = [];
    const gone: string[] = [];

    for (const query of queries) {
      const kept = keptOf(query.queryKey);

      if (Option.isSome(kept)) {
        const data =
          query.state.data === undefined
            ? null
            : yield* encoded(kept.value.kind, query).pipe(
                Effect.orElseSucceed(() => null)
              );

        if (data === null) {
          gone.push(query.queryHash);
        } else {
          entries.push({
            ...kept.value,
            at: query.state.dataUpdatedAt,
            data,
            hash: query.queryHash,
            key: query.queryKey,
          });
        }
      }
    }

    const store = storeOf(database);

    for (const hash of gone) {
      store.delete(hash);
    }

    for (const entry of entries) {
      store.put(entry);
    }

    const accounts = queries.find(
      ({ queryKey }) => Option.getOrNull(keptOf(queryKey))?.kind === "accounts"
    );

    if (accounts !== undefined) {
      const listed = Schema.decodeUnknownOption(Schema.toType(Accounts))(
        accounts.state.data
      );

      forgetOthers(
        database,
        new Set(Option.getOrElse(listed, () => []).map(({ email }) => email))
      );
    }
  });

const watch = (database: IDBDatabase, queryClient: QueryClient) => {
  const cache = queryClient.getQueryCache();
  const changed = new Set<string>();
  let isWaiting = false;

  const flush = () => {
    isWaiting = false;

    const queries = [...changed].flatMap((hash) => cache.get(hash) ?? []);

    changed.clear();
    Effect.runFork(write(database, queries).pipe(Effect.ignore));
  };

  cache.subscribe(({ query: { queryHash }, type }) => {
    if (type !== "updated") {
      return;
    }

    changed.add(queryHash);

    if (!isWaiting) {
      isWaiting = true;
      setTimeout(flush, WRITE_AFTER_MS);
    }
  });
};

/**
 * Draws the mail this device kept from its last visit, then keeps what Gmail answers: the app opens on the mail as it
 * last was, and reads it again behind. It waits for the device a moment at most.
 */
export const keepMail = async (queryClient: QueryClient, name = DATABASE) => {
  if (typeof indexedDB === "undefined") {
    return;
  }

  await Effect.runPromise(
    Effect.gen(function* keep() {
      const database = yield* open(name);

      yield* restore(database, queryClient).pipe(
        Effect.timeoutOption(LONGEST_WAIT)
      );

      watch(database, queryClient);
    }).pipe(Effect.timeoutOption(LONGEST_WAIT), Effect.ignore)
  );
};
