import { constVoid } from "effect/Function";
import { useEffect, useState } from "react";

import { Dialog, DialogContent } from "@courriel/ui/dialog";

import { ExclusiveKeys } from "#/modules/app/exclusive-keys.tsx";
import { loadGroupSettings } from "#/modules/settings/lazy-group-settings.ts";
import { SettingsPanes } from "#/modules/settings/settings-panes.tsx";
import type { SettingsPlace } from "#/modules/settings/settings-place.ts";
import { useCloseSettings } from "#/modules/settings/use-close-settings.ts";

export const SettingsDialog = ({
  place,
}: {
  readonly place: SettingsPlace | undefined;
}) => {
  const close = useCloseSettings();
  const [shown, setShown] = useState<SettingsPlace>(place ?? "groups");

  // WARNING: loaded ahead, so that the settings still open once the network is gone.
  useEffect(() => {
    loadGroupSettings().catch(constVoid);
  }, []);

  if (place !== undefined && place !== shown) {
    setShown(place);
  }

  return (
    <Dialog
      onOpenChange={(isAsked) => {
        if (!isAsked) {
          close();
        }
      }}
      open={place !== undefined}
    >
      {place === undefined ? null : (
        <div
          aria-hidden
          className="window-drag-in-modal h-title-bar fixed inset-x-0 top-0 z-50"
        />
      )}
      <DialogContent
        initialFocus="[aria-current=page]"
        showCloseButton={false}
        size="panes"
      >
        <ExclusiveKeys>
          <SettingsPanes place={shown} />
        </ExclusiveKeys>
      </DialogContent>
    </Dialog>
  );
};
