import { Data, Effect, Option, Schema } from "effect";
import { useSyncExternalStore } from "react";

import { keptChanges } from "#/lib/kept-changes.ts";
import { pictureFromLink } from "#/modules/accounts/picture-from-link.ts";

const keyOf = (account: string) => `picture:${account}`;

const changes = keptChanges("accountpicturechange");

const Kept = Schema.fromJsonString(
  Schema.Struct({ copy: Schema.String, link: Schema.String })
);

const decode = Schema.decodeUnknownOption(Kept);
const encode = Schema.encodeSync(Kept);

const read = (account: string) => localStorage.getItem(keyOf(account));

class PictureNotKept extends Data.TaggedError("PictureNotKept") {}

const asked = new Map<string, symbol>();

/** Keeps the picture at `link` as the one of an account, in place of the one it has, and tells whether it did: a picture forgotten while it loads is dropped. */
export const savePicture = (account: string, link: string) =>
  Effect.gen(function* save() {
    const turn = Symbol(account);
    asked.set(account, turn);

    const isDropped = () => asked.get(account) !== turn;

    const copy = yield* pictureFromLink(link).pipe(
      Effect.catch((error) =>
        isDropped() ? Effect.succeed(null) : Effect.fail(error)
      )
    );

    if (copy === null || isDropped()) {
      return false;
    }

    yield* Effect.try({
      catch: () => new PictureNotKept(),
      try: () => {
        localStorage.setItem(keyOf(account), encode({ copy, link }));
      },
    });
    changes.announce();

    return true;
  });

export const forgetPicture = (account: string) => {
  asked.delete(account);
  localStorage.removeItem(keyOf(account));
  changes.announce();
};

/** The picture of an account this device keeps, a `data:` URL, and the link it came from; `null` without one. */
export const useAccountPicture = (account: string) =>
  Option.getOrNull(
    decode(
      useSyncExternalStore(
        changes.subscribe,
        () => read(account),
        () => null
      )
    )
  );
