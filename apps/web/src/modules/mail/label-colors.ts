import { Array as Arr, Option, Result, Schema } from "effect";
import { useSyncExternalStore } from "react";

import { m } from "@courriel/i18n/messages";
import { toast } from "@courriel/ui/toast";

import { keptChanges } from "#/lib/kept-changes.ts";
import { useAccount } from "#/modules/accounts/account-context.ts";

const KEY = "label-colors";
const changes = keptChanges("labelcolorschange");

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

  changes.announce();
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
  const [moved, others] = Arr.partition(entriesOf(read()), (entry) =>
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

const groupOf = (label: string) => {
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
  const kept = useSyncExternalStore(changes.subscribe, read, () => null);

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

const NAMES: Readonly<Record<LabelColor, () => string>> = {
  blue: m.mail_label_color_blue,
  green: m.mail_label_color_green,
  orange: m.mail_label_color_orange,
  pink: m.mail_label_color_pink,
  purple: m.mail_label_color_purple,
  red: m.mail_label_color_red,
  teal: m.mail_label_color_teal,
  yellow: m.mail_label_color_yellow,
};

/** What a label without a color of its own looks like: the label it is under, when that one shows a color. */
export const noColorName = (
  label: string,
  colorOf: (label: string) => LabelColor | null
) => {
  const group = groupOf(label);

  return group === null || colorOf(group) === null
    ? m.mail_label_color_none()
    : m.mail_label_color_inherited({ name: group });
};

export const namedColors = () =>
  LABEL_COLORS.map((color) => ({ color, name: NAMES[color]() }));
