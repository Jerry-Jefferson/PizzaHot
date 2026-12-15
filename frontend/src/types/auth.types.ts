import type { MessageKey } from "@/locales/en";

import type { FormErrors } from "./form.types";
import type { Locale } from "./locale.types";
import type { Gender, User } from "./user.types";

export interface SignInPayload {
  email: string;
  password: string;
}

export type SignInField = keyof SignInPayload;

export type SignInErrors = FormErrors<SignInField>;

export interface SignUpPayload {
  email: string;
  password: string;
  confirmPassword: string;
  name?: string;
  surname?: string;
  gender?: Gender;
  locale?: Locale;
}

export interface SignUpFormValues {
  name: string;
  surname: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export type SignUpField = keyof SignUpFormValues;

export type SignUpErrors = FormErrors<SignUpField>;

export interface SignUpFormExpose {
  focusField: (field: SignUpField) => void;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface PasswordRule {
  id: string;
  messageKey: MessageKey;
  params?: Record<string, number>;
  test: (password: string) => boolean;
}
