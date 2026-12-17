import { RiSignpostLine } from "@remixicon/react";
import { Link } from "@tanstack/react-router";

import { m } from "@courriel/i18n/messages";
import { buttonVariants } from "@courriel/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@courriel/ui/empty";

import { AppLayout } from "#/modules/app/app-layout.tsx";

/** In place of a page no route matches: the 404 page. */
export const NotFoundPage = () => (
  <AppLayout>
    <div className="flex flex-1 flex-col justify-center">
      <Empty className="flex-none gap-6">
        <EmptyHeader className="gap-3">
          <span className="bg-card text-primary ring-primary/15 mb-4 flex size-16 items-center justify-center rounded-2xl shadow-md ring-1 *:size-7">
            <RiSignpostLine aria-hidden />
          </span>
          <EmptyTitle className="text-2xl font-semibold">
            {m.app_not_found_title()}
          </EmptyTitle>
          <EmptyDescription className="text-base">
            {m.app_not_found_description()}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link className={buttonVariants()} to="/">
            {m.app_not_found_back()}
          </Link>
        </EmptyContent>
      </Empty>
    </div>
  </AppLayout>
);
