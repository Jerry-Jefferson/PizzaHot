import { describe, it, expect } from "@jest/globals";
import { HttpStatus } from "@nestjs/common";
import { z } from "zod";
import { ERROR_CODES, VALIDATION_ISSUE_CODES } from "../../contracts/index.ts";
import { ValidationException } from "../../errors/index.ts";
import { ZodValidationPipe } from "../zod-validation.pipe.ts";

const schema = z
  .object({
    name: z.string({ error: "Name must be a string" }).min(1, { message: "Name cannot be empty" }),
    age: z.coerce.number().int().min(0).default(0),
    password: z.string().optional(),
    confirmPassword: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    params: { code: VALIDATION_ISSUE_CODES.passwordsMismatch },
  });

function validationErrorOf(run: () => unknown): ValidationException {
  try {
    run();
  } catch (error) {
    if (error instanceof ValidationException) {
      return error;
    }
    throw error;
  }
  throw new Error("expected a validation failure");
}

describe("ZodValidationPipe", () => {
  const pipe = new ZodValidationPipe(schema);

  it("returns the parsed value, not the input", () => {
    expect(pipe.transform({ name: "Anna", age: "31" })).toEqual({ name: "Anna", age: 31 });
  });

  it("fills in defaults for absent fields", () => {
    expect(pipe.transform({ name: "Anna" })).toEqual({ name: "Anna", age: 0 });
  });

  it("drops keys the schema does not declare", () => {
    expect(pipe.transform({ name: "Anna", role: "admin" })).toEqual({ name: "Anna", age: 0 });
  });

  it("throws a 400 VALIDATION_FAILED naming the failing field with its issue code", () => {
    const error = validationErrorOf(() => pipe.transform({ name: "" }));

    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(error.getResponse()).toEqual({
      statusCode: HttpStatus.BAD_REQUEST,
      code: ERROR_CODES.VALIDATION_FAILED,
      message: "Validation failed",
      formErrors: [],
      fieldErrors: {
        name: [{ code: VALIDATION_ISSUE_CODES.required, message: "Name cannot be empty" }],
      },
    });
  });

  it("reports a refinement without a path as a form error", () => {
    const error = validationErrorOf(() =>
      pipe.transform({ name: "Anna", password: "a", confirmPassword: "b" })
    );

    expect(error.formErrors).toEqual([
      { code: VALIDATION_ISSUE_CODES.passwordsMismatch, message: "Passwords do not match" },
    ]);
  });

  it("does not leak the submitted value into the issues", () => {
    const error = validationErrorOf(() => pipe.transform({ name: 42 }));

    expect(error.fieldErrors.name).toEqual([
      { code: VALIDATION_ISSUE_CODES.invalidType, message: "Name must be a string" },
    ]);
  });

  it("throws when the value is not an object at all", () => {
    expect(() => pipe.transform(undefined)).toThrow(ValidationException);
    expect(() => pipe.transform("a string")).toThrow(ValidationException);
  });
});
