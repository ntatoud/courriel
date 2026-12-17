import { RiArchiveLine, RiDeleteBinLine } from "@remixicon/react";

export const SwipeHint = () => (
  <span
    aria-hidden
    className="group-data-[swiping=left]/row:bg-destructive/15 group-data-[swiping=left]/row:text-destructive group-data-[swiping=left]/row:group-data-armed/row:bg-destructive group-data-[swiping=right]/row:bg-success/15 group-data-[swiping=right]/row:text-success group-data-[swiping=right]/row:group-data-armed/row:bg-success group-data-[swiping]/row:group-data-armed/row:text-background absolute inset-0 hidden items-center px-6 transition-colors duration-150 *:size-5 *:scale-75 *:transition-transform *:duration-200 *:ease-out group-data-armed/row:*:scale-110 group-data-[swiping=left]/row:flex group-data-[swiping=left]/row:justify-end group-data-[swiping=right]/row:flex"
  >
    <RiArchiveLine className="group-data-[swiping=left]/row:hidden" />
    <RiDeleteBinLine className="group-data-[swiping=right]/row:hidden" />
  </span>
);
