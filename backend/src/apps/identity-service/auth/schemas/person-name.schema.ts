import { z } from "zod";
import { VALIDATION_ISSUE_CODES } from "../../../../libs/contracts/index.ts";

export const PERSON_NAME_MAX_LENGTH = 100;
const PERSON_NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}' .-]*$/u;

export function personNameSchema(label: string) {
  return z
    .string({ error: `${label} must be a string` })
    .trim()
    .min(1, { message: `${label} must not be empty` })
    .max(PERSON_NAME_MAX_LENGTH, {
      message: `${label} must be at most ${String(PERSON_NAME_MAX_LENGTH)} characters`,
    })
    .refine((value) => PERSON_NAME_PATTERN.test(value), {
      message: `${label} may contain only letters, spaces, apostrophes, periods and hyphens`,
      params: { code: VALIDATION_ISSUE_CODES.personNamePattern },
    });
}
