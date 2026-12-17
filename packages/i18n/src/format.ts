import { getLocale } from "#/paraglide/runtime.js";
import type { Locale } from "#/paraglide/runtime.js";

const dateFormatsOf = (options: Intl.DateTimeFormatOptions) => {
  const formats: Readonly<Record<Locale, Intl.DateTimeFormat>> = {
    en: new Intl.DateTimeFormat("en", options),
    fr: new Intl.DateTimeFormat("fr", options),
  };

  return () => formats[getLocale()];
};

const dateTimeFormat = dateFormatsOf({
  dateStyle: "medium",
  timeStyle: "short",
});

const dateFormat = dateFormatsOf({ dateStyle: "medium" });

const timeFormat = dateFormatsOf({ timeStyle: "short" });

const dayOfYearFormat = dateFormatsOf({ day: "numeric", month: "short" });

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

/** A date and time, as people write them in the current Language: "Nov 30, 2026, 3:04 PM", "30 nov. 2026, 15:04". */
export const formatDateTime = (date: Date) => dateTimeFormat().format(date);

/** A day, without its time, as people write it in the current Language: "Nov 30, 2026", "30 nov. 2026". */
export const formatDate = (date: Date) => dateFormat().format(date);

/**
 * A past moment, as short as tells it from the others of a list at `now`: its time today ("3:04 PM", "15:04"), its day
 * this year ("Nov 30", "30 nov."), else its date.
 */
export const formatMoment = (date: Date, now: Date) => {
  if (date.toDateString() === now.toDateString()) {
    return timeFormat().format(date);
  }

  return date.getFullYear() === now.getFullYear()
    ? dayOfYearFormat().format(date)
    : formatDate(date);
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
