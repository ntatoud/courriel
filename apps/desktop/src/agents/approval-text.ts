import type { MailFilter } from "@courriel/contracts/mail/mail-filter";
import { m } from "@courriel/i18n/messages";
import type { Locale } from "@courriel/i18n/runtime";

import type { Act } from "#/agents/approval.ts";
import { oneLine } from "#/one-line.ts";

const MAX_SUBJECT = 80;

const MAX_LABEL = 225;

const MAX_ADDRESS = 320;

const QUOTES = /[\p{Quotation_Mark}ʺˮ˝״″‴‶‷⁗〃❛-❠🙶-🙸]/gu;

const ROW = 80;

const MAX_ROWS = 30;

// WARNING: a wide character takes two columns; one past U+FFFF is two code units long, and counts as two already.
const WIDE = /[\u1100-\u11FF\u2600-\u27BF\u2E80-\uD7FF\uE000-\uFFFF]/gu;

const columnsOf = (line: string) => line.replaceAll(WIDE, "$&$&").length;

const WORDS = {
  CreateFilter: [m.desktop_ask_filter, m.desktop_ask_filter_from_now_on],
  Delete: [m.desktop_ask_delete, m.desktop_ask_for_good],
  DeleteFilter: [m.desktop_ask_filter_delete, m.desktop_ask_filter_no_more],
  DeleteLabel: [m.desktop_ask_delete_label, m.desktop_ask_label_for_good],
  RemoveSignature: [m.desktop_ask_signature_remove, m.desktop_ask_for_good],
  SetSignature: [m.desktop_ask_signature, m.desktop_ask_signature_for_all],
  Spam: [m.desktop_ask_spam, m.desktop_ask_for_a_while],
  Trash: [m.desktop_ask_trash, m.desktop_ask_for_a_while],
  TrashSubscription: [
    m.desktop_ask_trash_subscription,
    m.desktop_ask_mail_for_a_while,
  ],
  UnsubscribeAndTrashSubscription: [
    m.desktop_ask_unsubscribe_and_trash,
    m.desktop_ask_unsubscribe_and_trash_for_good,
  ],
  UnsubscribeSubscription: [
    m.desktop_ask_unsubscribe,
    m.desktop_ask_unsubscribe_for_good,
  ],
  UpdateFilter: [m.desktop_ask_filter_update, m.desktop_ask_filter_from_now_on],
} as const satisfies Record<
  Act["action"] | "RemoveSignature",
  readonly [typeof m.desktop_ask_trash, typeof m.desktop_ask_for_a_while]
>;

const linesOf = (text: string) =>
  text
    .split("\n")
    .map((line) => oneLine(line, Infinity))
    .filter((line) => line !== "");

/** Whether the dialog shows the whole of a signature: it cannot scroll, and what is past its end would be approved unseen. */
export const isShownWhole = (text: string) =>
  linesOf(text).reduce(
    (rows, line) => rows + Math.ceil(columnsOf(line) / ROW),
    0
  ) <= MAX_ROWS;

/** WARNING: strangers wrote the subjects, the sender and the list, and the agent the label: out of their quotes, they could pass for the app. */
export const approvalText = (act: Act, locale: Locale) => {
  const language = { locale };

  const isRemoval =
    act.action === "SetSignature" && linesOf(act.text).length === 0;

  const [ask, warn] = WORDS[isRemoval ? "RemoveSignature" : act.action];

  const quoted = (text: string, length: number) =>
    m.desktop_ask_quoted(
      { text: oneLine(text.replaceAll(QUOTES, "'"), length) },
      language
    );

  const filterLines = ({
    from,
    keepsInbox,
    label,
    subject,
    to,
  }: typeof MailFilter.Type) => [
    ...[
      { name: m.mail_from({}, language), words: from },
      { name: m.compose_to({}, language), words: to },
      { name: m.compose_subject({}, language), words: subject },
    ].flatMap(({ name, words }) =>
      words === null
        ? []
        : [
            m.desktop_ask_filter_words(
              { name, words: quoted(words, Infinity) },
              language
            ),
          ]
    ),
    m.desktop_ask_label({ label: quoted(label, MAX_LABEL) }, language),
    keepsInbox
      ? m.desktop_ask_filter_keeps_inbox({}, language)
      : m.desktop_ask_filter_skips_inbox({}, language),
  ];

  const about = () => {
    if ("filter" in act) {
      return [
        ...filterLines(act.filter),
        ...("before" in act
          ? [
              "",
              m.desktop_ask_filter_before({}, language),
              ...filterLines(act.before),
            ]
          : []),
      ];
    }

    if (act.action === "SetSignature") {
      return isRemoval
        ? []
        : [
            m.desktop_ask_signature_new({}, language),
            ...linesOf(act.text).map((line) => quoted(line, Infinity)),
          ];
    }

    if (act.action === "DeleteLabel") {
      const label = quoted(act.label, MAX_LABEL);

      return [m.desktop_ask_label({ label }, language)];
    }

    if ("sender" in act) {
      const { count, list, sender } = act;

      return [
        m.desktop_ask_sender({ sender: quoted(sender, MAX_ADDRESS) }, language),
        ...(list === null
          ? []
          : [
              m.desktop_ask_list({ list: quoted(list, MAX_SUBJECT) }, language),
            ]),
        m.desktop_ask_messages({ count }, language),
      ];
    }

    const { count, subjects } = act;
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
      m.desktop_ask_account({ account: act.account }, language),
      ...about(),
      "",
      warn({}, language),
    ].join("\n"),
    message: ask({}, language),
  };
};
