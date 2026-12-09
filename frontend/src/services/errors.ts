import { isAxiosError } from "axios";

import type { ErrorParams, FieldErrors, ValidationIssue } from "@/types/form.types";

export const NETWORK_ERROR_CODE = "NETWORK_ERROR";

interface ApiErrorDetails {
  status: number | undefined;
  code?: string;
  params?: ErrorParams;
  formErrors?: ValidationIssue[];
  fieldErrors?: FieldErrors;
}

export class ApiError extends Error {
  override readonly name = "ApiError";
  readonly status: number | undefined;
  readonly code: string | undefined;
  readonly params: ErrorParams;
  readonly formErrors: ValidationIssue[];
  readonly fieldErrors: FieldErrors;

  constructor(
    message: string,
    { status, code, params = {}, formErrors = [], fieldErrors = {} }: ApiErrorDetails
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.params = params;
    this.formErrors = formErrors;
    this.fieldErrors = fieldErrors;
  }
}

interface ParsedBody {
  message: string;
  code?: string;
  params?: ErrorParams;
  formErrors?: ValidationIssue[];
  fieldErrors?: FieldErrors;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseParams(value: unknown): ErrorParams | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const entries = Object.entries(value).filter(
    (entry): entry is [string, string | number] =>
      typeof entry[1] === "string" || typeof entry[1] === "number"
  );
  return Object.fromEntries(entries);
}

function parseMessage(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string").join(", ");
  }
  return "";
}

function parseIssue(value: unknown): ValidationIssue | undefined {
  if (typeof value === "string") {
    return value ? { code: "", message: value } : undefined;
  }
  if (!isRecord(value)) {
    return undefined;
  }
  const code = typeof value.code === "string" ? value.code : "";
  const message = parseMessage(value.message);
  if (!code && !message) {
    return undefined;
  }
  const params = parseParams(value.params);
  return params ? { code, params, message } : { code, message };
}

function parseIssues(value: unknown): ValidationIssue[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map(parseIssue).filter((issue): issue is ValidationIssue => issue !== undefined);
}

function parseFieldErrors(value: unknown): FieldErrors {
  if (!isRecord(value)) {
    return {};
  }
  const entries = Object.entries(value)
    .map(([field, issues]): [string, ValidationIssue[]] => [field, parseIssues(issues)])
    .filter(([, issues]) => issues.length > 0);
  return Object.fromEntries(entries);
}

function parseBody(body: unknown): ParsedBody {
  if (!isRecord(body)) {
    return { message: "" };
  }
  return {
    message: parseMessage(body.message),
    code: typeof body.code === "string" && body.code ? body.code : undefined,
    params: parseParams(body.params),
    formErrors: parseIssues(body.formErrors),
    fieldErrors: parseFieldErrors(body.fieldErrors),
  };
}

export function toApiError(error: unknown): unknown {
  if (!isAxiosError(error)) {
    return error;
  }
  if (!error.response) {
    return new ApiError(error.message, { status: undefined, code: NETWORK_ERROR_CODE });
  }
  const { message, ...details } = parseBody(error.response.data);
  return new ApiError(message, { status: error.response.status, ...details });
}
