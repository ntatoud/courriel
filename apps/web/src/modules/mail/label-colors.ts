import { Array as Arr, Option, Result, Schema } from "effect";
import { useSyncExternalStore } from "react";

import { m } from "@courriel/i18n/messages";
import { toast } from "@courriel/ui/toast";

import { useAccount } from "#/modules/accounts/account-context.ts";

const KEY = "label-colors";
const CHANGE = "labelcolorschange";

export const LABEL_COLORS = [
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
  "pink",
] as const;

export type LabelColor = (typeof LABEL_COLORS)[number];

const Kept = Schema.fromJsonString(
  Schema.Array(
    Schema.Struct({
      color: Schema.Literals(LABEL_COLORS),
      email: Schema.String,
      label: Schema.String,
    })
  )
);

type Entry = (typeof Kept.Type)[number];

const decode = Schema.decodeUnknownOption(Kept);
const encode = Schema.encodeSync(Kept);

const read = () => localStorage.getItem(KEY);

const NONE: readonly Entry[] = [];

const entriesOf = (kept: string | null) =>
  Option.getOrElse(decode(kept), () => NONE);

const keep = (entries: readonly Entry[]) => {
  if (entries.length === 0) {
    localStorage.removeItem(KEY);
  } else {
    try {
      localStorage.setItem(KEY, encode(entries));
    } catch {
      toast.error(m.mail_label_color_failed());
    }
  }

  globalThis.dispatchEvent(new Event(CHANGE));
};

/** Keeps the color of a label on this device, `null` for none of its own. */
export const setLabelColor = (
  email: string,
  label: string,
  color: LabelColor | null
) => {
  const others = entriesOf(read()).filter(
    (entry) => entry.email !== email || entry.label !== label
  );

  keep(color === null ? others : [...others, { color, email, label }]);
};

export const renameLabelColors = (email: string, from: string, to: string) => {
  const [others, moved] = Arr.partition(entriesOf(read()), (entry) =>
    entry.email === email &&
    (entry.label === from || entry.label.startsWith(`${from}/`))
      ? Result.succeed({
          ...entry,
          label: `${to}${entry.label.slice(from.length)}`,
        })
      : Result.fail(entry)
  );

  const taken = new Set([to, ...moved.map(({ label }) => label)]);

  keep([
    ...others.filter(
      (entry) => entry.email !== email || !taken.has(entry.label)
    ),
    ...moved,
  ]);
};

export const forgetLabelColors = (account: string) => {
  keep(entriesOf(read()).filter(({ email }) => email !== account));
};

const subscribe = (onChange: () => void) => {
  globalThis.addEventListener(CHANGE, onChange);
  globalThis.addEventListener("storage", onChange);

  return () => {
    globalThis.removeEventListener(CHANGE, onChange);
    globalThis.removeEventListener("storage", onChange);
  };
};

export const groupOf = (label: string) => {
  const end = label.lastIndexOf("/");

  return end === -1 ? null : label.slice(0, end);
};

const shownColor = (
  colors: ReadonlyMap<string, LabelColor>,
  label: string
): LabelColor | null => {
  const group = groupOf(label);

  return (
    colors.get(label) ?? (group === null ? null : shownColor(colors, group))
  );
};

/** The colors of the labels of the account on screen: the one a label has of its own, and the one it shows, maybe its group's. */
export const useLabelColors = () => {
  const account = useAccount();
  const kept = useSyncExternalStore(subscribe, read, () => null);

  const colors = new Map(
    entriesOf(kept).flatMap((entry) =>
      entry.email === account ? [[entry.label, entry.color] as const] : []
    )
  );

  return {
    ownColor: (label: string) => colors.get(label) ?? null,
    shownColor: (label: string) => shownColor(colors, label),
  };
};
