import { ToastAction, ToastDescription, ToastTitle } from "@ui-sdk/react/toast";

const newTab = { rel: "noreferrer", target: "_blank" } as const;

export function ToastText({
  actionHref,
  actionKey,
}: Readonly<{ actionHref: string | undefined; actionKey: string | null }>) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <ToastTitle className="font-semibold" />
      <ToastDescription className="text-muted-foreground" />
      <div className="flex items-center gap-2 empty:hidden">
        <ToastAction
          className="focus-visible:ring-ring/50 rounded-sm font-medium underline underline-offset-4 focus-visible:ring-3 focus-visible:outline-none"
          {...(actionHref === undefined ? {} : newTab)}
        />
        {actionKey === null ? null : (
          <kbd className="bg-muted text-muted-foreground rounded-sm px-1.5 py-0.5 text-xs pointer-coarse:hidden">
            {actionKey}
          </kbd>
        )}
      </div>
    </div>
  );
}
