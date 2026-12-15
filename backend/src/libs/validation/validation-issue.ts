import type { z } from "zod";
import {
  VALIDATION_ISSUE_CODES,
  type ErrorParams,
  type ValidationIssue,
  type ValidationIssueCode,
} from "../contracts/error-codes.constant.ts";

type ZodIssue = z.core.$ZodIssue;

interface IssueCode {
  code: ValidationIssueCode;
  params?: ErrorParams;
}

const KNOWN_ISSUE_CODES: ReadonlySet<string> = new Set(Object.values(VALIDATION_ISSUE_CODES));

function isValidationIssueCode(value: unknown): value is ValidationIssueCode {
  return typeof value === "string" && KNOWN_ISSUE_CODES.has(value);
}

function toParamValue(value: unknown): string | number | undefined {
  if (typeof value === "number" || typeof value === "string") {
    return value;
  }
  if (typeof value === "bigint") {
    return Number(value);
  }
  return value instanceof Date ? value.toISOString() : undefined;
}

function customIssueCode(params: Record<string, unknown> | undefined): IssueCode {
  const { code, ...rest } = params ?? {};
  if (!isValidationIssueCode(code)) {
    return { code: VALIDATION_ISSUE_CODES.invalid };
  }
  const issueParams: ErrorParams = {};
  for (const [key, value] of Object.entries(rest)) {
    const paramValue = toParamValue(value);
    if (paramValue !== undefined) {
      issueParams[key] = paramValue;
    }
  }
  return Object.keys(issueParams).length > 0 ? { code, params: issueParams } : { code };
}

function tooSmallCode(issue: z.core.$ZodIssueTooSmall): IssueCode {
  const min = toParamValue(issue.minimum) ?? 0;
  switch (issue.origin) {
    case "string":
      return min === 1
        ? { code: VALIDATION_ISSUE_CODES.required }
        : { code: VALIDATION_ISSUE_CODES.minLength, params: { min } };
    case "number":
    case "int":
    case "bigint":
      return min === 0 && !issue.inclusive
        ? { code: VALIDATION_ISSUE_CODES.positive }
        : { code: VALIDATION_ISSUE_CODES.min, params: { min } };
    case "array":
    case "set":
      return { code: VALIDATION_ISSUE_CODES.minItems, params: { min } };
    default:
      return { code: VALIDATION_ISSUE_CODES.invalid };
  }
}

function tooBigCode(issue: z.core.$ZodIssueTooBig): IssueCode {
  const max = toParamValue(issue.maximum) ?? 0;
  switch (issue.origin) {
    case "string":
      return { code: VALIDATION_ISSUE_CODES.maxLength, params: { max } };
    case "number":
    case "int":
    case "bigint":
      return { code: VALIDATION_ISSUE_CODES.max, params: { max } };
    case "array":
    case "set":
      return { code: VALIDATION_ISSUE_CODES.maxItems, params: { max } };
    default:
      return { code: VALIDATION_ISSUE_CODES.invalid };
  }
}

function invalidTypeCode(issue: z.core.$ZodIssueInvalidType): IssueCode {
  if (issue.input === undefined) {
    return { code: VALIDATION_ISSUE_CODES.required };
  }
  if (issue.expected === "int") {
    return { code: VALIDATION_ISSUE_CODES.integer };
  }
  if (issue.expected === "date") {
    return { code: VALIDATION_ISSUE_CODES.invalidDate };
  }
  return { code: VALIDATION_ISSUE_CODES.invalidType };
}

function invalidFormatCode(issue: z.core.$ZodIssueInvalidStringFormat): IssueCode {
  switch (issue.format) {
    case "email":
      return { code: VALIDATION_ISSUE_CODES.emailInvalid };
    case "uuid":
    case "guid":
      return { code: VALIDATION_ISSUE_CODES.uuid };
    default:
      return { code: VALIDATION_ISSUE_CODES.invalidFormat };
  }
}

function issueCode(issue: ZodIssue): IssueCode {
  switch (issue.code) {
    case "custom":
      return customIssueCode(issue.params);
    case "too_small":
      return tooSmallCode(issue);
    case "too_big":
      return tooBigCode(issue);
    case "invalid_type":
      return invalidTypeCode(issue);
    case "invalid_format":
      return invalidFormatCode(issue);
    case "invalid_value":
      return {
        code: VALIDATION_ISSUE_CODES.invalidOption,
        params: { options: issue.values.map(String).join(", ") },
      };
    case "unrecognized_keys":
      return {
        code: VALIDATION_ISSUE_CODES.unrecognizedKeys,
        params: { keys: issue.keys.join(", ") },
      };
    default:
      return { code: VALIDATION_ISSUE_CODES.invalid };
  }
}

export function toValidationIssue(issue: ZodIssue): ValidationIssue {
  return { ...issueCode(issue), message: issue.message };
}

export function groupValidationIssues(issues: readonly ZodIssue[]): {
  formErrors: ValidationIssue[];
  fieldErrors: Record<string, ValidationIssue[]>;
} {
  const formErrors: ValidationIssue[] = [];
  const fieldErrors: Record<string, ValidationIssue[]> = {};
  for (const issue of issues) {
    const field = issue.path[0];
    const validationIssue = toValidationIssue(issue);
    if (field === undefined) {
      formErrors.push(validationIssue);
    } else {
      const key = String(field);
      (fieldErrors[key] ??= []).push(validationIssue);
    }
  }
  return { formErrors, fieldErrors };
}
