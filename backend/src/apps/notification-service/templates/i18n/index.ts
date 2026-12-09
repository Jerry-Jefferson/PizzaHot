import { DEFAULT_LOCALE, isLocale, type Locale } from "../../../../libs/contracts/index.ts";
import { de } from "./de.ts";
import { en, type EmailMessages } from "./en.ts";

const EMAIL_MESSAGES: Record<Locale, EmailMessages> = { en, de };

export function emailMessages(locale: unknown): EmailMessages {
  return EMAIL_MESSAGES[isLocale(locale) ? locale : DEFAULT_LOCALE];
}

export type { EmailMessages };
