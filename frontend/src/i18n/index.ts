import { createI18n, type I18n } from "vue-i18n";

import { de } from "@/locales/de";
import { en, type MessageSchema } from "@/locales/en";
import type { Locale } from "@/types/locale.types";
import { DEFAULT_LOCALE } from "@/utils/constants/locale.constants";
import { readStoredLocale } from "@/utils/locale";

type PerLocale<T> = Record<Locale, T>;

export type AppI18n = I18n<
  PerLocale<MessageSchema>,
  PerLocale<unknown>,
  PerLocale<unknown>,
  string,
  false
>;

export function createAppI18n(locale: Locale = readStoredLocale()): AppI18n {
  return createI18n<[MessageSchema], Locale, false>({
    locale,
    fallbackLocale: DEFAULT_LOCALE,
    messages: { en, de },
  });
}
