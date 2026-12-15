import type { Locale } from "@/types/locale.types";
import type { DatePickerValue } from "@/types/ui.types";
import { APP_NAME } from "@/utils/constants/ui.constants";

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

const percentFormatter = perLocale(
  (intlLocale) => new Intl.NumberFormat(intlLocale, { style: "percent", maximumFractionDigits: 0 })
);

const NUMERIC_PART_TYPES: ReadonlySet<Intl.NumberFormatPartTypes> = new Set([
  "integer",
  "group",
  "decimal",
  "fraction",
]);

export interface NumberAffix {
  prefix: string;
  suffix: string;
}

function affixOf(formatter: Intl.NumberFormat, sample: number): NumberAffix {
  const parts = formatter.formatToParts(sample);
  const numericIndexes = parts.flatMap((part, index) =>
    NUMERIC_PART_TYPES.has(part.type) ? [index] : []
  );
  const first = numericIndexes[0] ?? parts.length;
  const last = numericIndexes[numericIndexes.length - 1] ?? parts.length;
  const join = (slice: Intl.NumberFormatPart[]): string => slice.map((part) => part.value).join("");
  return { prefix: join(parts.slice(0, first)), suffix: join(parts.slice(last + 1)) };
}

const monthYearFormatter = perLocale(
  (intlLocale) => new Intl.DateTimeFormat(intlLocale, { month: "short", year: "numeric" })
);

export function toIntlLocale(locale: Locale): string {
  return INTL_LOCALES[locale];
}

export function formatPrice(value: number | string, locale: Locale): string {
  return priceFormatter(locale).format(Number(value));
}

export function formatWholePrice(value: number | string, locale: Locale): string {
  return wholePriceFormatter(locale).format(Number(value));
}

export function formatPercent(value: number, locale: Locale): string {
  return percentFormatter(locale).format(value / 100);
}

export function getCurrencyAffix(locale: Locale): NumberAffix {
  return affixOf(wholePriceFormatter(locale), 1);
}

export function getPercentAffix(locale: Locale): NumberAffix {
  return affixOf(percentFormatter(locale), 0.01);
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

export function formatDocumentTitle(title?: string | null): string {
  const trimmed = title?.trim();
  return trimmed ? `${trimmed} · ${APP_NAME}` : APP_NAME;
}

export function toSingleDate(value: DatePickerValue): Date | null {
  return value instanceof Date ? value : null;
}
