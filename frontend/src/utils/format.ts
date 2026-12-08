import type { Locale } from "@/types/locale.types";

const INTL_LOCALES: Record<Locale, string> = { en: "en-US", de: "de-DE" };
const CURRENCY = "USD";
const SHORT_ID_LENGTH = 8;

function perLocale<TFormatter>(
  create: (intlLocale: string) => TFormatter
): (locale: Locale) => TFormatter {
  const cache = new Map<Locale, TFormatter>();
  return (locale) => {
    let formatter = cache.get(locale);
    if (!formatter) {
      formatter = create(INTL_LOCALES[locale]);
      cache.set(locale, formatter);
    }
    return formatter;
  };
}

const priceFormatter = perLocale(
  (intlLocale) =>
    new Intl.NumberFormat(intlLocale, {
      style: "currency",
      currency: CURRENCY,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
);

const wholePriceFormatter = perLocale(
  (intlLocale) =>
    new Intl.NumberFormat(intlLocale, {
      style: "currency",
      currency: CURRENCY,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })
);

const dateFormatter = perLocale(
  (intlLocale) =>
    new Intl.DateTimeFormat(intlLocale, { month: "short", day: "numeric", year: "numeric" })
);

const dateTimeFormatter = perLocale(
  (intlLocale) =>
    new Intl.DateTimeFormat(intlLocale, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    })
);

const weekdayDateFormatter = perLocale(
  (intlLocale) =>
    new Intl.DateTimeFormat(intlLocale, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    })
);

const paddedTimeFormatter = perLocale(
  (intlLocale) => new Intl.DateTimeFormat(intlLocale, { hour: "2-digit", minute: "2-digit" })
);

const longDateFormatter = perLocale(
  (intlLocale) =>
    new Intl.DateTimeFormat(intlLocale, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    })
);

const monthYearFormatter = perLocale(
  (intlLocale) => new Intl.DateTimeFormat(intlLocale, { month: "short", year: "numeric" })
);

export function formatPrice(value: number | string, locale: Locale): string {
  return priceFormatter(locale).format(Number(value));
}

export function formatWholePrice(value: number | string, locale: Locale): string {
  return wholePriceFormatter(locale).format(Number(value));
}

export function formatDate(value: string | Date, locale: Locale): string {
  return dateFormatter(locale).format(new Date(value));
}

export function formatDateTime(value: string | Date, locale: Locale): string {
  return dateTimeFormatter(locale).format(new Date(value));
}

export function formatOrderDateTime(value: string | Date, locale: Locale): string {
  const date = new Date(value);
  return `${weekdayDateFormatter(locale).format(date)} · ${paddedTimeFormatter(locale).format(date)}`;
}

export function formatLongDate(value: string | Date, locale: Locale): string {
  return longDateFormatter(locale).format(new Date(value));
}

export function formatMonthYear(value: string | Date, locale: Locale): string {
  return monthYearFormatter(locale).format(new Date(value));
}

export function shortId(uuid: string): string {
  return `#${uuid.slice(0, SHORT_ID_LENGTH)}`;
}
