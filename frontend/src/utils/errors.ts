import type { MessageKey } from "@/locales/en";
import { ApiError } from "@/services/errors";
import type { ErrorParams, FieldErrors, ValidationIssue } from "@/types/form.types";
import { API_ERROR_CODES } from "@/utils/constants/error-code.constants";

export interface ErrorTranslator {
  t(key: MessageKey, params?: ErrorParams): string;
  te(key: string): boolean;
}

const NOT_FOUND_STATUSES: ReadonlySet<number> = new Set([400, 404]);

function isMessageKey(key: string, translator: ErrorTranslator): key is MessageKey {
  return translator.te(key);
}

export function toApiMessageKey(code: string): string {
  const camelCase = code
    .toLowerCase()
    .replace(/_([a-z0-9])/g, (_match, letter: string) => letter.toUpperCase());
  return `errors.api.${camelCase}`;
}

export function translateIssue(issue: ValidationIssue, translator: ErrorTranslator): string {
  return isMessageKey(issue.code, translator)
    ? translator.t(issue.code, issue.params)
    : issue.message;
}

export function getFieldErrors(error: unknown): FieldErrors {
  return error instanceof ApiError ? error.fieldErrors : {};
}

export function getErrorStatus(error: unknown): number | undefined {
  return error instanceof ApiError ? error.status : undefined;
}

export function getErrorCode(error: unknown): string | undefined {
  return error instanceof ApiError ? error.code : undefined;
}

export function getFirstFieldErrors<TField extends string>(
  error: unknown,
  fields: readonly TField[],
  translator: ErrorTranslator
): Partial<Record<TField, string>> {
  const fieldErrors = getFieldErrors(error);
  const result: Partial<Record<TField, string>> = {};
  for (const field of fields) {
    const issue = fieldErrors[field]?.[0];
    if (issue) {
      result[field] = translateIssue(issue, translator);
    }
  }
  return result;
}

export function isEmailNotVerifiedError(error: unknown): boolean {
  return getErrorCode(error) === API_ERROR_CODES.AUTH_EMAIL_NOT_VERIFIED;
}

function firstIssue(error: ApiError): ValidationIssue | undefined {
  return error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0];
}

function getApiErrorMessage(error: ApiError, translator: ErrorTranslator): string | undefined {
  const issue = firstIssue(error);
  const issueMessage = issue ? translateIssue(issue, translator) : "";
  if (issueMessage) {
    return issueMessage;
  }
  const key = error.code ? toApiMessageKey(error.code) : "";
  if (isMessageKey(key, translator)) {
    return translator.t(key, error.params);
  }
  return error.message || undefined;
}

function readErrorMessage(error: unknown, translator: ErrorTranslator): string | undefined {
  if (error instanceof ApiError) {
    return getApiErrorMessage(error, translator);
  }
  return error instanceof Error && error.message ? error.message : undefined;
}

export function getErrorMessage(error: unknown, translator: ErrorTranslator): string {
  return readErrorMessage(error, translator) ?? translator.t("errors.fallback");
}

export function isNotFoundError(error: unknown): boolean {
  const status = getErrorStatus(error);
  return status !== undefined && NOT_FOUND_STATUSES.has(status);
}
