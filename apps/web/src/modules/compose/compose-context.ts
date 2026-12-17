import { createContext, use } from "react";

import type { Draft } from "#/modules/compose/draft.ts";

interface Compose {
  /** Opens a message to write; the one open before it goes to Gmail's drafts. */
  readonly write: (draft: Draft) => void;
  /** Opens again the message the app went away with in an account, once; with another open, it goes to Gmail's drafts. */
  readonly restore: (account: string) => void;
  readonly discard: (draft: Draft) => void;
}

export const ComposeContext = createContext<Compose | null>(null);

export const useCompose = () => {
  const compose = use(ComposeContext);

  if (compose === null) {
    throw new Error("useCompose is called outside ComposeProvider");
  }

  return compose;
};
