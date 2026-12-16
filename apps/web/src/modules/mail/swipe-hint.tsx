import { RiArchiveLine, RiDeleteBinLine } from "@remixicon/react";

export const SwipeHint = () => (
  <span
    aria-hidden
    className="group-data-[swiping=left]/row:bg-destructive/15 group-data-[swiping=left]/row:text-destructive group-data-[swiping=right]/row:bg-success/15 group-data-[swiping=right]/row:text-success absolute inset-0 hidden items-center px-6 *:size-5 group-data-swiping/row:flex group-data-[swiping=left]/row:justify-end"
  >
    <RiArchiveLine className="group-data-[swiping=left]/row:hidden" />
    <RiDeleteBinLine className="group-data-[swiping=right]/row:hidden" />
  </span>
);
