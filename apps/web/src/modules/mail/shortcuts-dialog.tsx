import {
  useFormatForDisplay,
  useHotkeyRegistrations,
} from "@tanstack/react-hotkeys";
import type { HotkeyRegistrationView } from "@tanstack/react-hotkeys";
import { Array as Arr } from "effect";

import { m } from "@courriel/i18n/messages";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@courriel/ui/responsive-dialog";

import { ExclusiveKeys } from "#/modules/app/exclusive-keys.tsx";
import {
  isShortcutId,
  shortcutGroup,
  shortcutName,
} from "#/modules/shortcuts/shortcut-groups.ts";

const labelOf = ({
  appHotkeyId = "",
  meta,
}: HotkeyRegistrationView["options"]) =>
  isShortcutId(appHotkeyId)
    ? {
        group: shortcutGroup(appHotkeyId),
        name: meta?.name ?? shortcutName(appHotkeyId),
      }
    : { ...meta };

const Shortcuts = () => {
  const formatForDisplay = useFormatForDisplay();

  const listed = useHotkeyRegistrations().flatMap(({ hotkey, options }) => {
    const { group = "", name = "" } = labelOf(options);

    return name === "" ? [] : [{ group, keys: formatForDisplay(hotkey), name }];
  });

  return (
    <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
      {Object.entries(Arr.groupBy(listed, ({ group }) => group)).map(
        ([group, items]) => (
          <section className="flex flex-col gap-2" key={group}>
            <h3 className="text-muted-foreground text-xs font-medium">
              {group}
            </h3>
            <dl className="flex flex-col gap-2">
              {items.map(({ keys, name }) => (
                <div
                  className="flex items-center justify-between gap-4 text-sm"
                  key={name}
                >
                  <dt>{name}</dt>
                  <dd>
                    <kbd className="bg-muted text-muted-foreground rounded-sm px-1.5 py-0.5 text-xs">
                      {keys}
                    </kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )
      )}
    </div>
  );
};

export const ShortcutsDialog = ({
  isOpen,
  onOpenChange,
}: {
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
}) => (
  <ResponsiveDialog onOpenChange={onOpenChange} open={isOpen}>
    <ResponsiveDialogContent className="sm:max-w-2xl">
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{m.mail_shortcuts()}</ResponsiveDialogTitle>
      </ResponsiveDialogHeader>
      <ExclusiveKeys>
        <Shortcuts />
      </ExclusiveKeys>
    </ResponsiveDialogContent>
  </ResponsiveDialog>
);
