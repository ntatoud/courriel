import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { buttonVariants } from "@courriel/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@courriel/ui/empty";

export const DeadEnd = ({
  back,
  className,
  description,
  icon,
  title,
}: {
  readonly back: string;
  readonly className?: string;
  readonly description: string;
  readonly icon: ReactNode;
  readonly title: string;
}) => (
  <div className="flex flex-1 flex-col justify-center">
    <Empty className={`flex-none gap-6 ${className ?? ""}`}>
      <EmptyHeader className="gap-3">
        <span className="bg-card text-primary ring-primary/15 mb-4 flex size-16 items-center justify-center rounded-2xl shadow-md ring-1 *:size-7">
          {icon}
        </span>
        <EmptyTitle className="text-2xl font-semibold">{title}</EmptyTitle>
        <EmptyDescription className="text-base">{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link className={buttonVariants()} to="/">
          {back}
        </Link>
      </EmptyContent>
    </Empty>
  </div>
);
