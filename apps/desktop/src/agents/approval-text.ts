import { m } from "@courriel/i18n/messages";
import type { Locale } from "@courriel/i18n/runtime";

import type { Deletion } from "#/agents/approval.ts";
import { oneLine } from "#/one-line.ts";

const MAX_SUBJECT = 80;

const MAX_LABEL = 225;

const QUOTES = /[\p{Quotation_Mark}ʺˮ˝״″‴‶‷⁗〃❛-❠🙶-🙸]/gu;

const WORDS = {
  Delete: [m.desktop_ask_delete, m.desktop_ask_for_good],
  DeleteLabel: [m.desktop_ask_delete_label, m.desktop_ask_label_for_good],
  Spam: [m.desktop_ask_spam, m.desktop_ask_for_a_while],
  Trash: [m.desktop_ask_trash, m.desktop_ask_for_a_while],
} as const satisfies Record<
  Deletion["action"],
  readonly [typeof m.desktop_ask_trash, typeof m.desktop_ask_for_a_while]
>;

/** WARNING: a stranger wrote the subjects, and the agent the label: out of their quotes, they could pass for the app. */
export const approvalText = (deletion: Deletion, locale: Locale) => {
  const language = { locale };
  const [ask, warn] = WORDS[deletion.action];

  const quoted = (text: string, length: number) =>
    m.desktop_ask_quoted(
      { text: oneLine(text.replaceAll(QUOTES, "'"), length) },
      language
    );

  const about = () => {
    if (deletion.action === "DeleteLabel") {
      const label = quoted(deletion.label, MAX_LABEL);

      return [m.desktop_ask_label({ label }, language)];
    }

    const { count, subjects } = deletion;
    const rest = count - subjects.length;

    return [
      m.desktop_ask_count({ count }, language),
      ...subjects.map((subject) =>
        oneLine(subject, MAX_SUBJECT) === ""
          ? m.mail_no_subject({}, language)
          : quoted(subject, MAX_SUBJECT)
      ),
      ...(rest > 0 ? [m.desktop_ask_more({ count: rest }, language)] : []),
    ];
  };

  return {
    detail: [
      m.desktop_ask_account({ account: deletion.account }, language),
      ...about(),
      "",
      warn({}, language),
    ].join("\n"),
    message: ask({}, language),
  };
};
