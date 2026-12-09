import { type AppI18n, createAppI18n } from "@/i18n";
import { de } from "@/locales/de";
import { de as deAccount } from "@/locales/de/account";
import { de as deAdmin } from "@/locales/de/admin";
import { en as enAccount } from "@/locales/en/account";
import { en as enAdmin } from "@/locales/en/admin";
import type { Locale } from "@/types/locale.types";

export function createTestI18n(locale: Locale = "en"): AppI18n {
  const i18n = createAppI18n(locale);
  i18n.global.mergeLocaleMessage("en", { ...enAccount, ...enAdmin });
  i18n.global.mergeLocaleMessage("de", { ...de, ...deAccount, ...deAdmin });
  return i18n;
}
