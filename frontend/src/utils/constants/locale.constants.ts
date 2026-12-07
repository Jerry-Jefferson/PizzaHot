import type { Locale, LocaleOption } from "@/types/locale.types";

export const SUPPORTED_LOCALES = ["en", "de"] as const satisfies readonly Locale[];

export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_STORAGE_KEY = "pizzahot.locale";

export const LOCALE_OPTIONS: readonly LocaleOption[] = [
  { value: "en", label: "English", code: "EN" },
  { value: "de", label: "Deutsch", code: "DE" },
];

export const LANGUAGE_MENU_LABEL = "Language";
