import { HotkeysProvider } from "@tanstack/react-hotkeys";
import { useId } from "react";
import type { ReactNode } from "react";

/** Around the content of a dialog: a key pressed in it must not sort the mail behind. */
export const ExclusiveKeys = ({
  children,
}: {
  readonly children: ReactNode;
}) => (
  <HotkeysProvider exclusive scope={useId()}>
    {children}
  </HotkeysProvider>
);
