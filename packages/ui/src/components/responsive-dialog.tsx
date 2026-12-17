"use client";

import type { DrawerContentState } from "@ui-sdk/react/drawer";
import { createContext, use } from "react";
import type { ComponentProps, PointerEvent, ReactNode } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@courriel/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  useDrawerController,
} from "@courriel/ui/drawer";
import type { DrawerController } from "@courriel/ui/drawer";

import { useIsMobile } from "#/hooks/use-mobile.ts";

const AsDrawer = createContext(false);

const Dismiss = createContext<(() => void) | undefined>(undefined);

// WARNING: ui-sdk lands a press during a nested dialog's exit on it, so the backdrop below closes its own dialog then.
const dismissPastExit =
  (dismiss: (() => void) | undefined) =>
  (event: PointerEvent<HTMLDivElement>) => {
    const backdrop = event.currentTarget;

    if (
      dismiss !== undefined &&
      Object.hasOwn(backdrop.dataset, "open") &&
      backdrop.ownerDocument.querySelector("[data-nested][data-closed]")
    ) {
      dismiss();
    }
  };

/** @systomic-parts ResponsiveDialogContent ResponsiveDialogTitle */
function ResponsiveDialog<Payload = unknown>({
  onOpenChange,
  children,
  ...options
}: {
  controller?: ResponsiveDialogController<Payload>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
}) {
  const asDrawer = useIsMobile();

  const handleOpenChange = (open: boolean) => {
    onOpenChange?.(open);
  };

  const dismiss =
    options.open === undefined
      ? undefined
      : () => {
          handleOpenChange(false);
        };

  return (
    <AsDrawer value={asDrawer}>
      <Dismiss value={dismiss}>
        {asDrawer ? (
          <Drawer {...options} onOpenChange={handleOpenChange}>
            {children}
          </Drawer>
        ) : (
          <Dialog {...options} onOpenChange={handleOpenChange}>
            {children}
          </Dialog>
        )}
      </Dismiss>
    </AsDrawer>
  );
}

interface PartProps {
  className?: string | undefined;
  children?: ReactNode;
}

type ResponsiveDialogContentState<Payload> = Pick<
  DrawerContentState<Payload>,
  "open" | "payload"
>;

function ResponsiveDialogContent<Payload = unknown>({
  className,
  children,
}: {
  className?: string | undefined;
  children?:
    | ReactNode
    | ((state: ResponsiveDialogContentState<Payload>) => ReactNode);
}) {
  const onBackdropPointerDown = dismissPastExit(use(Dismiss));

  return use(AsDrawer) ? (
    <DrawerContent<Payload>
      className={className}
      onBackdropPointerDown={onBackdropPointerDown}
    >
      {children}
    </DrawerContent>
  ) : (
    <DialogContent<Payload>
      className={className}
      onBackdropPointerDown={onBackdropPointerDown}
    >
      {children}
    </DialogContent>
  );
}

function ResponsiveDialogHeader(props: ComponentProps<"div">) {
  return use(AsDrawer) ? (
    <DrawerHeader {...props} />
  ) : (
    <DialogHeader {...props} />
  );
}

function ResponsiveDialogFooter(props: ComponentProps<"div">) {
  return use(AsDrawer) ? (
    <DrawerFooter {...props} />
  ) : (
    <DialogFooter {...props} />
  );
}

function ResponsiveDialogTitle(props: PartProps) {
  return use(AsDrawer) ? (
    <DrawerTitle {...props} />
  ) : (
    <DialogTitle {...props} />
  );
}

function ResponsiveDialogDescription(props: PartProps) {
  return use(AsDrawer) ? (
    <DrawerDescription {...props} />
  ) : (
    <DialogDescription {...props} />
  );
}

/** A drawer's controller, which a dialog takes too: the one the dialog is created with keeps working across sizes. */
const useResponsiveDialogController = useDrawerController;

type ResponsiveDialogController<Payload = unknown> = DrawerController<Payload>;

export {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  useResponsiveDialogController,
};
