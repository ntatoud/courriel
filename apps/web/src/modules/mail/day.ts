import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";

const DAYS = ["today", "yesterday", "week", "earlier"] as const;

type Day = (typeof DAYS)[number];

const NAMES: Readonly<Record<Day, () => string>> = {
  earlier: m.mail_day_earlier,
  today: m.mail_day_today,
  week: m.mail_day_week,
  yesterday: m.mail_day_yesterday,
};

export const dayName = (day: Day) => NAMES[day]();

const DAYS_PER_WEEK = 7;

const daysBefore = (now: Date, days: number) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);

const dayOf = (date: Date | null, now: Date) => {
  if (date === null) {
    return "earlier";
  }

  if (date >= daysBefore(now, 0)) {
    return "today";
  }

  if (date >= daysBefore(now, 1)) {
    return "yesterday";
  }

  return date >= daysBefore(now, DAYS_PER_WEEK - 1) ? "week" : "earlier";
};

/** Conversations under the day they came, the days without any left out; each day keeps their order. */
export const byDay = (
  conversations: readonly ConversationSummary[],
  now: Date
) =>
  DAYS.flatMap((day) => {
    const items = conversations.filter(({ date }) => dayOf(date, now) === day);

    return items.length === 0 ? [] : [{ day, items }];
  });
