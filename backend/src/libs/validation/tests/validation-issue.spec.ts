import { describe, it, expect } from "@jest/globals";
import { z } from "zod";
import { VALIDATION_ISSUE_CODES } from "../../contracts/index.ts";
import { groupValidationIssues, toValidationIssue } from "../validation-issue.ts";

function firstIssue(schema: z.ZodType, value: unknown): z.core.$ZodIssue {
  const result = schema.safeParse(value, { reportInput: true });
  if (result.success) {
    throw new Error("expected the value to be rejected");
  }
  const [issue] = result.error.issues;
  if (!issue) {
    throw new Error("expected at least one issue");
  }
  return issue;
}

function codeOf(schema: z.ZodType, value: unknown): { code: string; params?: object } {
  const { code, params } = toValidationIssue(firstIssue(schema, value));
  return params ? { code, params } : { code };
}

describe("toValidationIssue", () => {
  it("keeps the schema's English message", () => {
    const issue = toValidationIssue(
      firstIssue(z.string().min(1, { message: "Name cannot be empty" }), "")
    );

    expect(issue).toEqual({
      code: VALIDATION_ISSUE_CODES.required,
      message: "Name cannot be empty",
    });
  });

  it.each([
    ["a missing value", z.string(), undefined, { code: VALIDATION_ISSUE_CODES.required }],
    ["a value of the wrong type", z.string(), 5, { code: VALIDATION_ISSUE_CODES.invalidType }],
    [
      "a fraction where an integer is expected",
      z.number().int(),
      1.5,
      { code: VALIDATION_ISSUE_CODES.integer },
    ],
    ["an unparsable date", z.coerce.date(), "nope", { code: VALIDATION_ISSUE_CODES.invalidDate }],
    ["an empty string", z.string().min(1), "", { code: VALIDATION_ISSUE_CODES.required }],
    [
      "a string that is too short",
      z.string().min(8),
      "abc",
      { code: VALIDATION_ISSUE_CODES.minLength, params: { min: 8 } },
    ],
    [
      "a string that is too long",
      z.string().max(3),
      "abcd",
      { code: VALIDATION_ISSUE_CODES.maxLength, params: { max: 3 } },
    ],
    ["a non-positive number", z.number().positive(), 0, { code: VALIDATION_ISSUE_CODES.positive }],
    [
      "a number below the minimum",
      z.number().min(1),
      0,
      { code: VALIDATION_ISSUE_CODES.min, params: { min: 1 } },
    ],
    [
      "a number above the maximum",
      z.number().max(12),
      13,
      { code: VALIDATION_ISSUE_CODES.max, params: { max: 12 } },
    ],
    [
      "too few items",
      z.array(z.string()).min(1),
      [],
      { code: VALIDATION_ISSUE_CODES.minItems, params: { min: 1 } },
    ],
    [
      "too many items",
      z.array(z.string()).max(1),
      ["a", "b"],
      { code: VALIDATION_ISSUE_CODES.maxItems, params: { max: 1 } },
    ],
    ["an invalid email", z.email(), "nope", { code: VALIDATION_ISSUE_CODES.emailInvalid }],
    ["an invalid UUID", z.uuid(), "nope", { code: VALIDATION_ISSUE_CODES.uuid }],
    [
      "a string not matching a pattern",
      z.string().regex(/^a$/),
      "b",
      { code: VALIDATION_ISSUE_CODES.invalidFormat },
    ],
    [
      "a value outside an enum",
      z.enum(["delivery", "pickup"]),
      "drone",
      { code: VALIDATION_ISSUE_CODES.invalidOption, params: { options: "delivery, pickup" } },
    ],
    [
      "an unknown key in a strict object",
      z.strictObject({}),
      { extra: 1 },
      { code: VALIDATION_ISSUE_CODES.unrecognizedKeys, params: { keys: "extra" } },
    ],
    [
      "a date that is too early",
      z.date().min(new Date(2000, 0, 1)),
      new Date(1999, 0, 1),
      { code: VALIDATION_ISSUE_CODES.invalid },
    ],
  ])("maps %s", (_label, schema, value, expected) => {
    expect(codeOf(schema, value)).toEqual(expected);
  });

  it("takes the code and params of a refinement from its params", () => {
    const schema = z.number().refine((value) => value <= 100, {
      params: { code: VALIDATION_ISSUE_CODES.percentageMax, max: 100, ignored: { nested: true } },
    });

    expect(codeOf(schema, 120)).toEqual({
      code: VALIDATION_ISSUE_CODES.percentageMax,
      params: { max: 100 },
    });
  });

  it("falls back to a generic code for a refinement without a known code", () => {
    const schema = z.string().refine(() => false, { params: { code: "made.up" } });

    expect(codeOf(schema, "x")).toEqual({ code: VALIDATION_ISSUE_CODES.invalid });
  });
});

describe("groupValidationIssues", () => {
  it("splits issues into per-field errors keyed by the top-level field", () => {
    const schema = z.object({
      address: z.object({ street: z.string().min(1) }),
      name: z.string().min(1),
    });

    const result = schema.safeParse({ address: { street: "" }, name: "" });
    if (result.success) {
      throw new Error("expected the value to be rejected");
    }
    const { formErrors, fieldErrors } = groupValidationIssues(result.error.issues);

    expect(formErrors).toEqual([]);
    expect(Object.keys(fieldErrors)).toEqual(["address", "name"]);
    expect(fieldErrors.address?.[0]?.code).toBe(VALIDATION_ISSUE_CODES.required);
  });

  it("collects issues without a path as form errors", () => {
    const schema = z.string().refine(() => false, {
      params: { code: VALIDATION_ISSUE_CODES.passwordsMismatch },
    });

    const result = schema.safeParse("x");
    if (result.success) {
      throw new Error("expected the value to be rejected");
    }

    expect(groupValidationIssues(result.error.issues)).toEqual({
      formErrors: [{ code: VALIDATION_ISSUE_CODES.passwordsMismatch, message: expect.any(String) }],
      fieldErrors: {},
    });
  });
});
