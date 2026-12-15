import type { ValidationRuleCollection } from "@vuelidate/core";
import { helpers, maxLength } from "@vuelidate/validators";

import type { MessageKey } from "@/locales/en";
import type { PasswordRule } from "@/types/auth.types";

type Translate = (key: MessageKey, params?: Record<string, number>) => string;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    id: "length",
    messageKey: "validation.password.minLength",
    params: { min: PASSWORD_MIN_LENGTH },
    test: (password) => password.length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: "uppercase",
    messageKey: "validation.password.uppercase",
    test: (password) => /[A-Z]/.test(password),
  },
  {
    id: "lowercase",
    messageKey: "validation.password.lowercase",
    test: (password) => /[a-z]/.test(password),
  },
  {
    id: "digit",
    messageKey: "validation.password.digit",
    test: (password) => /\d/.test(password),
  },
  {
    id: "special",
    messageKey: "validation.password.special",
    test: (password) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password),
  },
];

export function passwordRuleValidators(t: Translate): ValidationRuleCollection {
  return {
    ...Object.fromEntries(
      PASSWORD_RULES.map((rule) => [
        rule.id,
        helpers.withMessage(
          () => t(rule.messageKey, rule.params),
          (value: string) => value === "" || rule.test(value)),
      ])
    ),
    maxLength: helpers.withMessage(
      () => t("validation.password.maxLength", { max: PASSWORD_MAX_LENGTH }),
      maxLength(PASSWORD_MAX_LENGTH)
    ),
  };
}
