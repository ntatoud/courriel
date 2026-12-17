"use client";

import { Toast, ToastRegion } from "@ui-sdk/react/toast";
import type { ToastData } from "@ui-sdk/react/toast";

import { ToastCloseButton } from "#/lib/toast-close-button.tsx";
import { ToastIcon } from "#/lib/toast-icon.tsx";
import { ToastText } from "#/lib/toast-text.tsx";

/**
 * Where the toasts of `toast()` show, stacked along the top or the bottom of the page (`side`), at its left, center or right (`align`): render it once, near the root. The bottom suits an app whose toolbar is at the top, and which is used in quick succession.
 * A typed toast (`toast.success`, `toast.error`...) shows its type's icon and a tint of its color, so it stands out from the page.
 * Its `action` shows under its text, as a link that opens in a new tab when it has an `href`, beside the key that `actionKey` gives it.
 * The stack follows the variables ui-sdk sets on the region and each toast (`--toast-index`, `--toast-height`...).
 */
function Toaster({
  actionKey = () => null,
  align = "center",
  side = "top",
}: {
  actionKey?: (shown: ToastData) => string | null;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
}) {
  return (
    <ToastRegion
      side={side}
      align={align}
      className="m-4 h-(--toast-front-height) w-[min(356px,calc(100vw-2rem))] [--away:1] data-expanded:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*12px)] data-[align=center]:mx-0 data-[side=bottom]:[--away:-1] data-[side=top]:mt-[calc(var(--title-bar-height)+1rem)]"
    >
      {(shown) => (
        <Toast className="group bg-popover text-popover-foreground data-[type=error]:border-destructive/50 data-[type=error]:from-destructive/12 data-[type=info]:border-primary/50 data-[type=info]:from-primary/12 data-[type=success]:border-success/50 data-[type=success]:from-success/12 data-[type=warning]:border-warning/50 data-[type=warning]:from-warning/12 absolute inset-x-0 z-[calc(100-var(--toast-index))] flex h-(--toast-height) translate-x-(--toast-swipe-x,0px) translate-y-[calc(var(--y)+var(--toast-swipe-y,0px))] scale-[calc(1-var(--toast-index)*0.05)] items-start gap-3 overflow-hidden rounded-2xl border p-4 text-sm shadow-xl ring-1 ring-black/5 transition-[translate,scale,opacity,height] duration-400 select-none [--y:calc(var(--toast-index)*12px*var(--away))] not-data-front:not-data-expanded:h-(--toast-front-height) in-data-[side=bottom]:bottom-0 in-data-[side=top]:top-0 data-ending-style:opacity-0 data-expanded:scale-100 data-expanded:[--y:calc((var(--toast-offset)+var(--toast-index)*12px)*var(--away))] data-starting-style:transition-none data-starting-style:not-data-front:opacity-0 data-starting-style:data-front:[--y:calc(-100%*var(--away))] data-swiping:transition-none data-[type=error]:bg-linear-to-r data-[type=error]:to-transparent data-[type=info]:bg-linear-to-r data-[type=info]:to-transparent data-[type=success]:bg-linear-to-r data-[type=success]:to-transparent data-[type=warning]:bg-linear-to-r data-[type=warning]:to-transparent motion-reduce:transition-opacity">
          <ToastIcon />
          <ToastText
            actionHref={shown.action?.href}
            actionKey={actionKey(shown)}
          />
          <ToastCloseButton />
        </Toast>
      )}
    </ToastRegion>
  );
}

export { Toaster };

export { toast } from "@ui-sdk/react/toast";
