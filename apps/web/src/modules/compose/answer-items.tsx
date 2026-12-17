import { MenuItem } from "@courriel/ui/menu";

import { useAnswers } from "#/modules/compose/use-answers.ts";
import type { Answered } from "#/modules/compose/use-answers.ts";
import { shortcutName } from "#/modules/shortcuts/shortcut-groups.ts";

const WAYS = ["compose.reply", "compose.reply-all", "compose.forward"] as const;

/** The places of `AnswerItems`, for a message that is not there to answer. */
export const NoAnswerItems = () =>
  WAYS.map((way) => (
    <MenuItem disabled key={way}>
      {shortcutName(way)}
    </MenuItem>
  ));

/** The ways to answer a message. `keepsPlaces` leaves one that does not suit it disabled, for a menu open since before the message was read: its items stay under the pointer. */
export const AnswerItems = ({
  keepsPlaces = false,
  ...answered
}: Answered & { readonly keepsPlaces?: boolean }) => {
  const answers = useAnswers(answered);

  return WAYS.map((way) => {
    const answer = answers.find(({ shortcut }) => shortcut === way);

    if (answer === undefined) {
      return keepsPlaces ? (
        <MenuItem disabled key={way}>
          {shortcutName(way)}
        </MenuItem>
      ) : null;
    }

    const { icon: Icon, name, start } = answer;

    return (
      <MenuItem key={way} onSelect={start}>
        <Icon aria-hidden />
        {name}
      </MenuItem>
    );
  });
};
