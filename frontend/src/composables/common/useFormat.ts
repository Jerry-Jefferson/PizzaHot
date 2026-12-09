import { computed, type ComputedRef } from "vue";
import { useI18n } from "vue-i18n";

import type { Locale } from "@/types/locale.types";
import { DEFAULT_LOCALE } from "@/utils/constants/locale.constants";
import {
  formatDate,
  formatDateTime,
  formatLongDate,
  formatMonthYear,
  formatOrderDateTime,
  formatPercent,
  formatPrice,
  formatWholePrice,
  getCurrencyAffix,
  getPercentAffix,
  type NumberAffix,
  toIntlLocale,
} from "@/utils/format";
import { isLocale } from "@/utils/locale";

type DateValue = string | Date;

export interface LocaleFormatters {
  locale: ComputedRef<Locale>;
  intlLocale: ComputedRef<string>;
  currencyAffix: ComputedRef<NumberAffix>;
  percentAffix: ComputedRef<NumberAffix>;
  formatPrice: (value: number | string) => string;
  formatWholePrice: (value: number | string) => string;
  formatDate: (value: DateValue) => string;
  formatDateTime: (value: DateValue) => string;
  formatOrderDateTime: (value: DateValue) => string;
  formatLongDate: (value: DateValue) => string;
  formatMonthYear: (value: DateValue) => string;
  formatPercent: (value: number) => string;
}

export function useFormat(): LocaleFormatters {
  const { locale: i18nLocale } = useI18n();
  const locale = computed<Locale>(() =>
    isLocale(i18nLocale.value) ? i18nLocale.value : DEFAULT_LOCALE
  );

  return {
    locale,
    intlLocale: computed(() => toIntlLocale(locale.value)),
    currencyAffix: computed(() => getCurrencyAffix(locale.value)),
    percentAffix: computed(() => getPercentAffix(locale.value)),
    formatPrice: (value) => formatPrice(value, locale.value),
    formatWholePrice: (value) => formatWholePrice(value, locale.value),
    formatDate: (value) => formatDate(value, locale.value),
    formatDateTime: (value) => formatDateTime(value, locale.value),
    formatOrderDateTime: (value) => formatOrderDateTime(value, locale.value),
    formatLongDate: (value) => formatLongDate(value, locale.value),
    formatMonthYear: (value) => formatMonthYear(value, locale.value),
    formatPercent: (value) => formatPercent(value, locale.value),
  };
}
