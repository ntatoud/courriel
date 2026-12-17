import { Option, Schema } from "effect";
import { useSyncExternalStore } from "react";

import { keptChanges } from "#/lib/kept-changes.ts";

const changes = keptChanges("panelwidthchange");

const PANELS = {
  list: { key: "list-width", max: 640, min: 320 },
  sidebar: { key: "sidebar-width", max: 400, min: 208 },
} as const;

const decode = Schema.decodeUnknownOption(
  Schema.NumberFromString.check(Schema.isFinite())
);

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** The width this device kept for a column, `null` until the User resizes it. */
export const usePanelWidth = (panel: keyof typeof PANELS) => {
  const { key, max, min } = PANELS[panel];

  const kept = useSyncExternalStore(
    changes.subscribe,
    () => read(key),
    () => null
  );

  const onResize = (width: number) => {
    try {
      localStorage.setItem(key, String(width));
    } catch {
      // WARNING: a full or blocked storage leaves the column at its last kept width.
    }

    changes.announce();
  };

  const width = Option.match(decode(kept), {
    onNone: () => null,
    onSome: (value) => Math.min(Math.max(value, min), max),
  });

  return { max, min, onResize, width };
};
