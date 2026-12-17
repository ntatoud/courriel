import { MenuItem } from "@courriel/ui/menu";

import { ANSWER_ICONS, useAnswers } from "#/modules/compose/use-answers.ts";
import type { Answered } from "#/modules/compose/use-answers.ts";
import { MenuKey } from "#/modules/shortcuts/menu-key.tsx";
import { shortcutName } from "#/modules/shortcuts/shortcut-groups.ts";

const WAYS = ["compose.reply", "compose.reply-all", "compose.forward"] as const;

const AnswerItem = ({
  start,
  way,
}: {
  readonly start: (() => void) | undefined;
  readonly way: (typeof WAYS)[number];
}) => {
  const Icon = ANSWER_ICONS[way];

  return (
    <MenuItem disabled={start === undefined} onSelect={start}>
      <Icon aria-hidden />
      {shortcutName(way)}
      <MenuKey id={way} />
    </MenuItem>
  );
};

/** The places of `AnswerItems`, for a message that is not there to answer. */
export const NoAnswerItems = () =>
  WAYS.map((way) => <AnswerItem key={way} start={undefined} way={way} />);

/** The ways to answer a message. `keepsPlaces` leaves one that does not suit it disabled, for a menu open since before the message was read: its items stay under the pointer. */
export const AnswerItems = ({
  keepsPlaces = false,
  ...answered
}: Answered & { readonly keepsPlaces?: boolean }) => {
  const answers = useAnswers(answered);

  return WAYS.map((way) => {
    const answer = answers.find(({ shortcut }) => shortcut === way);

    return answer !== undefined || keepsPlaces ? (
      <AnswerItem key={way} start={answer?.start} way={way} />
    ) : null;
  });
};
