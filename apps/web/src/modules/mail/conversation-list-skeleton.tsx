import { Skeleton } from "@courriel/ui/skeleton";

const ROWS = [
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
] as const;

export const ConversationListSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col">
    {ROWS.map((row) => (
      <div className="flex flex-col gap-2 border-b px-4 py-3" key={row}>
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3.5 w-full" />
      </div>
    ))}
  </div>
);
