import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";

import { ActButton } from "#/modules/mail/act-button.tsx";
import { useTriageActs } from "#/modules/mail/use-triage-acts.tsx";

const ON_A_ROW = new Set(["Archive", "MarkRead", "Trash"]);

export const RowActions = ({
  conversation,
}: {
  readonly conversation: ConversationSummary;
}) => {
  const targets = [conversation];
  const acts = useTriageActs(targets);

  return (
    <div className="bg-row-hover group-has-data-[status=active]/row:bg-row-selected absolute top-1.5 right-3 hidden rounded-4xl pointer-fine:group-hover/row:flex">
      {acts.flatMap(({ act, icon, label }) =>
        ON_A_ROW.has(act._tag)
          ? [
              <ActButton
                act={act}
                icon={icon}
                key={act._tag}
                label={label}
                size="icon-sm"
                targets={targets}
              />,
            ]
          : []
      )}
    </div>
  );
};
