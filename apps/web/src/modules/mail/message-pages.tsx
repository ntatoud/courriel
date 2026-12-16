import { RiArrowLeftSLine, RiArrowRightSLine } from "@remixicon/react";
import { Link } from "@tanstack/react-router";

import { MESSAGES_PER_PAGE } from "@courriel/contracts/mail/message-page";
import { m } from "@courriel/i18n/messages";
import { buttonVariants } from "@courriel/ui/button";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@courriel/ui/pagination";

const className = buttonVariants({ size: "icon", variant: "ghost" });

/** Where `page` stands among `total` messages, with the pages before and after it. */
export const MessagePages = ({
  page,
  total,
}: {
  readonly page: number;
  readonly total: number;
}) => {
  const last = Math.min(page * MESSAGES_PER_PAGE, total);

  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem>
          <Link
            aria-label={m.ui_previous_page()}
            className={className}
            disabled={page === 1}
            search={{ page: page - 1 }}
            to="/"
          >
            <RiArrowLeftSLine aria-hidden />
          </Link>
        </PaginationItem>
        <PaginationItem>
          <span className="text-muted-foreground px-2 text-sm tabular-nums">
            {m.mail_count({
              first: (page - 1) * MESSAGES_PER_PAGE + 1,
              last,
              total,
            })}
          </span>
        </PaginationItem>
        <PaginationItem>
          <Link
            aria-label={m.ui_next_page()}
            className={className}
            disabled={last >= total}
            search={{ page: page + 1 }}
            to="/"
          >
            <RiArrowRightSLine aria-hidden />
          </Link>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
};
