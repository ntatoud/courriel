import { getLocale } from "#/paraglide/runtime.js";
import type { Locale } from "#/paraglide/runtime.js";

const dateTimeFormatOf = (locale: Locale) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });

const dateTimeFormats: Readonly<Record<Locale, Intl.DateTimeFormat>> = {
  en: dateTimeFormatOf("en"),
  fr: dateTimeFormatOf("fr"),
};

/** A date and time, as people write them in the current Language: "Nov 30, 2026, 3:04 PM", "30 nov. 2026, 15:04". */
export const formatDateTime = (date: Date) =>
  dateTimeFormats[getLocale()].format(date);

const dateFormatOf = (locale: Locale) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

const dateFormats: Readonly<Record<Locale, Intl.DateTimeFormat>> = {
  en: dateFormatOf("en"),
  fr: dateFormatOf("fr"),
};

const dayFormatOf = (locale: Locale) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });

const dayFormats: Readonly<Record<Locale, Intl.DateTimeFormat>> = {
  en: dayFormatOf("en"),
  fr: dayFormatOf("fr"),
};

/** A calendar day kept as `YYYY-MM-DD`, as people write it in the current Language: "Dec 25, 2026", "25 déc. 2026". */
export const formatDay = (day: string) =>
  dayFormats[getLocale()].format(new Date(`${day}T00:00:00Z`));

const timeFormatOf = (locale: Locale) =>
  new Intl.DateTimeFormat(locale, { timeStyle: "short" });

const timeFormats: Readonly<Record<Locale, Intl.DateTimeFormat>> = {
  en: timeFormatOf("en"),
  fr: timeFormatOf("fr"),
};

const dayOfYearFormatOf = (locale: Locale) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });

const dayOfYearFormats: Readonly<Record<Locale, Intl.DateTimeFormat>> = {
  en: dayOfYearFormatOf("en"),
  fr: dayOfYearFormatOf("fr"),
};

/**
 * A past moment, as short as tells it from the others of a list at `now`: its time today ("3:04 PM", "15:04"), its day
 * this year ("Nov 30", "30 nov."), else its date.
 */
export const formatMoment = (date: Date, now: Date) => {
  if (date.toDateString() === now.toDateString()) {
    return timeFormats[getLocale()].format(date);
  }

  return date.getFullYear() === now.getFullYear()
    ? dayOfYearFormats[getLocale()].format(date)
    : formatDate(date);
};

const BYTES_PER_UNIT = 1000;

const sizeFormatOf = (locale: Locale, unit: string) =>
  new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
    style: "unit",
    unit,
    unitDisplay: "short",
  });

const sizeFormatsOf = (locale: Locale) =>
  ["byte", "kilobyte", "megabyte", "gigabyte"].map((unit) =>
    sizeFormatOf(locale, unit)
  );

const sizeFormats: Readonly<Record<Locale, readonly Intl.NumberFormat[]>> = {
  en: sizeFormatsOf("en"),
  fr: sizeFormatsOf("fr"),
};

/** The size of a file, in its largest whole unit: "2.4 MB", "2,4 Mo". */
export const formatFileSize = (bytes: number) => {
  const power = Math.floor(
    Math.log(Math.max(bytes, 1)) / Math.log(BYTES_PER_UNIT)
  );

  return (
    sizeFormats[getLocale()][power]?.format(bytes / BYTES_PER_UNIT ** power) ??
    ""
  );
};

const DECIMAL_BASE = 10;

/** A day, without its time, as people write it in the current Language: "Nov 30, 2026", "30 nov. 2026". */
export const formatDate = (date: Date) => dateFormats[getLocale()].format(date);

/**
 * The digits after the decimal point of `currency`'s minor unit (ISO 4217): 2 for EUR, 0 for JPY, 3 for KWD. The same
 * in every Language.
 */
export const currencyFractionDigits = (currency: string) =>
  new Intl.NumberFormat("en", { currency, style: "currency" }).resolvedOptions()
    .maximumFractionDigits ?? 2;

/** How many of `currency`'s minor units make one major unit: 100 cents to the euro, 1 yen to the yen. */
export const minorUnitsPerMajor = (currency: string) =>
  DECIMAL_BASE ** currencyFractionDigits(currency);

/**
 * A price kept in minor units of `currency` (ISO 4217, "EUR"), as people write it in the current Language: 123450 is
 * "€1,234.50", "1 234,50 €". The Language sets the separators and where the symbol goes, never the currency.
 */
export const formatPrice = (minor: number, currency: string) =>
  new Intl.NumberFormat(getLocale(), { currency, style: "currency" }).format(
    minor / minorUnitsPerMajor(currency)
  );

const currencyNamesOf = (locale: Locale) =>
  new Intl.DisplayNames(locale, { type: "currency" });

const currencyNames: Readonly<Record<Locale, Intl.DisplayNames>> = {
  en: currencyNamesOf("en"),
  fr: currencyNamesOf("fr"),
};

/** The name of a currency (ISO 4217, "USD") in the current Language: "US Dollar", "dollar des États-Unis". */
export const currencyName = (currency: string) =>
  currencyNames[getLocale()].of(currency) ?? currency;

const MS_PER_SECOND = 1000;

const SECONDS_PER = {
  day: 86_400,
  hour: 3600,
  minute: 60,
  month: 2_592_000,
  week: 604_800,
} as const;

const AGO_UNITS = ["month", "week", "day", "hour", "minute"] as const;

const timeAgoFormatOf = (locale: Locale) =>
  new Intl.RelativeTimeFormat(locale, { numeric: "always", style: "short" });

const nowFormatOf = (locale: Locale) =>
  new Intl.RelativeTimeFormat(locale, { numeric: "auto" });

const timeAgoFormats: Readonly<Record<Locale, Intl.RelativeTimeFormat>> = {
  en: timeAgoFormatOf("en"),
  fr: timeAgoFormatOf("fr"),
};

const nowFormats: Readonly<Record<Locale, Intl.RelativeTimeFormat>> = {
  en: nowFormatOf("en"),
  fr: nowFormatOf("fr"),
};

/**
 * How long before `now` a moment was, in its largest whole unit, as people write it in the current Language: "5 min.
 * ago", "il y a 3 h". Under a minute, "now".
 */
export const formatTimeAgo = (date: Date, now: Date) => {
  const seconds = Math.max(0, (now.getTime() - date.getTime()) / MS_PER_SECOND);
  const unit = AGO_UNITS.find((each) => seconds >= SECONDS_PER[each]);

  return unit === undefined
    ? nowFormats[getLocale()].format(0, "second")
    : timeAgoFormats[getLocale()].format(
        -Math.floor(seconds / SECONDS_PER[unit]),
        unit
      );
};
