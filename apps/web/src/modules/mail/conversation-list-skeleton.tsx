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
    <Skeleton className="mx-4 mt-2 mb-2.5 h-3 w-16" />
    {ROWS.map((row) => (
      <div className="flex flex-col gap-2 py-3 pr-4 pl-9" key={row}>
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3.5 w-full" />
      </div>
    ))}
  </div>
);
