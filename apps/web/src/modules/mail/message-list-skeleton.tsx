import { Skeleton } from "@courriel/ui/skeleton";

const ROWS = ["first", "second", "third", "fourth", "fifth", "sixth"] as const;

export const MessageListSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col gap-3">
    {ROWS.map((row) => (
      <Skeleton className="h-16" key={row} />
    ))}
  </div>
);
