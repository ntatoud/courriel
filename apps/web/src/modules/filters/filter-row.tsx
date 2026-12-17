import { RiDeleteBinLine, RiPencilLine } from "@remixicon/react";

import { labelFolder } from "@courriel/contracts/mail/folder";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import type { KeptFilter } from "#/modules/filters/kept-filters.ts";
import { LabelBadge } from "#/modules/mail/label-badge.tsx";

export const FilterRow = ({
  isLabelGone,
  kept: {
    filter: { from, keepsInbox, label, subject, to },
  },
  onDelete,
  onEdit,
}: {
  readonly isLabelGone: boolean;
  readonly kept: KeptFilter;
  readonly onDelete: () => void;
  readonly onEdit: () => void;
}) => {
  const criteria = [
    { name: m.mail_from(), words: from },
    { name: m.compose_to(), words: to },
    { name: m.compose_subject(), words: subject },
  ].filter(({ words }) => words !== null);

  const said = criteria.map(({ words }) => words).join(", ");

  return (
    <li className="flex items-center gap-2 px-4 py-3 text-sm">
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <dl className="flex max-w-full flex-col gap-0.5">
          {criteria.map(({ name, words }) => (
            <div className="flex gap-2" key={name}>
              <dt className="text-muted-foreground shrink-0">{name}</dt>
              <dd className="min-w-0 wrap-anywhere">{words}</dd>
            </div>
          ))}
        </dl>
        <LabelBadge id={labelFolder(label)} />
        {keepsInbox ? (
          <p className="text-muted-foreground text-xs">
            {m.filters_keeps_inbox()}
          </p>
        ) : null}
        {isLabelGone ? (
          <p className="text-destructive text-xs">{m.filters_label_gone()}</p>
        ) : null}
      </div>
      <Button
        aria-label={m.filters_edit_of({ words: said })}
        onClick={onEdit}
        size="icon-sm"
        variant="ghost"
      >
        <RiPencilLine aria-hidden />
      </Button>
      <Button
        aria-label={m.filters_delete_of({ words: said })}
        onClick={onDelete}
        size="icon-sm"
        variant="ghost"
      >
        <RiDeleteBinLine aria-hidden />
      </Button>
    </li>
  );
};
