import { MenuItem } from "@courriel/ui/menu";

import { useAnswers } from "#/modules/compose/use-answers.ts";
import type { Answered } from "#/modules/compose/use-answers.ts";

export const AnswerItems = (answered: Answered) =>
  useAnswers(answered).map(({ icon: Icon, name, start }) => (
    <MenuItem key={name} onSelect={start}>
      <Icon aria-hidden />
      {name}
    </MenuItem>
  ));
