import { createContext, use } from "react";

import type { Category } from "@courriel/contracts/mail/category";
import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";

import type { Act, GroupAct, Target } from "#/modules/mail/mail-act.ts";

interface Triage {
  readonly act: (act: Act, targets: readonly Target[]) => Promise<void>;
  readonly clearGroup: (category: Category, act: GroupAct) => Promise<void>;
  readonly filterFrom: (address: string) => void;
  readonly folder: string;
  readonly isOffline: boolean;
  readonly query: string;
  /** Marks read a conversation the User opened, the selection left as it is: opening is no act on it. */
  readonly readOpened: (target: Target) => Promise<void>;
  readonly select: (ids: readonly string[]) => void;
  readonly selected: ReadonlySet<string>;
  readonly undoLast: () => void;
  readonly unsubscribe: (message: ConversationMessage) => Promise<void>;
}

export const TriageContext = createContext<Triage | null>(null);

/** What the User can do to the conversations of the folder on screen; only under `TriageProvider`. */
export const useTriage = () => {
  const triage = use(TriageContext);

  if (triage === null) {
    throw new Error("useTriage is called outside TriageProvider");
  }

  return triage;
};
