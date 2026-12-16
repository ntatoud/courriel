import type { ReactNode } from "react";

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@courriel/ui/empty";

/** What a list or page shows with nothing in it: an icon, why, and what to do next. */
export const EmptyState = ({
  action,
  className,
  description,
  icon,
  title,
}: {
  readonly action?: ReactNode;
  readonly className?: string;
  readonly description: string;
  readonly icon: ReactNode;
  readonly title: string;
}) => (
  <Empty className={className}>
    <EmptyHeader className="gap-2">
      <div className="bg-card text-primary ring-primary/15 mb-4 flex size-16 items-center justify-center rounded-2xl shadow-md ring-1 *:size-7">
        {icon}
      </div>
      <EmptyTitle className="font-semibold">{title}</EmptyTitle>
      <EmptyDescription>{description}</EmptyDescription>
    </EmptyHeader>
    {action === undefined ? null : <EmptyContent>{action}</EmptyContent>}
  </Empty>
);
