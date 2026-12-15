import { describe, expect, it } from "vitest";

import { ApiError } from "@/services/errors";
import type { ValidationIssue } from "@/types/form.types";
import {
  getErrorCode,
  getErrorMessage,
  getErrorStatus,
  getFieldErrors,
  getFirstFieldErrors,
  isEmailNotVerifiedError,
  isNotFoundError,
  toApiMessageKey,
  translateIssue,
} from "@/utils/errors";

import { createTestI18n } from "../helpers/i18n";

const english = createTestI18n("en").global;
const german = createTestI18n("de").global;

const FALLBACK = "Something went wrong. Please try again.";

const issue = (overrides: Partial<ValidationIssue> = {}): ValidationIssue => ({
  code: "validation.required",
  message: "Name must not be empty",
  ...overrides,
});

describe("toApiMessageKey", () => {
  it.each([
    ["CART_QUANTITY_LIMIT", "errors.api.cartQuantityLimit"],
    ["NOT_FOUND", "errors.api.notFound"],
    ["NETWORK_ERROR", "errors.api.networkError"],
  ])("maps %s to its message key", (code, expected) => {
    expect(toApiMessageKey(code)).toBe(expected);
  });
});

describe("translateIssue", () => {
  it("translates a known code with its params", () => {
    const result = translateIssue(
      issue({ code: "validation.maxLength", params: { max: 100 } }),
      english
    );

    expect(result).toBe("Must be at most 100 characters");
  });

  it("falls back to the server message for an unknown code", () => {
    expect(translateIssue(issue({ code: "validation.somethingNew" }), english)).toBe(
      "Name must not be empty"
    );
  });
});

describe("getFieldErrors", () => {
  it("returns the field issues of an ApiError", () => {
    const error = new ApiError("Validation failed", {
      status: 400,
      fieldErrors: { email: [issue({ code: "validation.emailInvalid" })] },
    });

    expect(getFieldErrors(error)).toEqual({ email: [issue({ code: "validation.emailInvalid" })] });
  });

  it.each([
    ["an ApiError without field errors", new ApiError("Not found", { status: 404 })],
    ["a plain Error", new Error("boom")],
    ["a non-error value", "oops"],
  ])("returns an empty object for %s", (_name, error) => {
    expect(getFieldErrors(error)).toEqual({});
  });
});

describe("getErrorStatus", () => {
  it("returns the status of an ApiError", () => {
    expect(getErrorStatus(new ApiError("Taken", { status: 409 }))).toBe(409);
  });

  it.each([
    ["an ApiError without a status", new ApiError("Offline", { status: undefined })],
    ["a plain Error", new Error("x")],
  ])("returns undefined for %s", (_name, error) => {
    expect(getErrorStatus(error)).toBeUndefined();
  });
});

describe("getErrorCode", () => {
  it("returns the code of an ApiError", () => {
    expect(getErrorCode(new ApiError("Taken", { status: 409, code: "PIZZA_NAME_TAKEN" }))).toBe(
      "PIZZA_NAME_TAKEN"
    );
  });

  it.each([
    ["an ApiError without a code", new ApiError("Taken", { status: 409 })],
    ["a plain Error", new Error("x")],
  ])("returns undefined for %s", (_name, error) => {
    expect(getErrorCode(error)).toBeUndefined();
  });
});

describe("getErrorMessage", () => {
  it("translates the first form issue before anything else", () => {
    const error = new ApiError("Validation failed", {
      status: 400,
      code: "VALIDATION_FAILED",
      formErrors: [issue({ code: "validation.passwordsMismatch" })],
      fieldErrors: { name: [issue()] },
    });

    expect(getErrorMessage(error, english)).toBe("Passwords do not match");
  });

  it("translates the first field issue when there is no form issue", () => {
    const error = new ApiError("Validation failed", {
      status: 400,
      code: "VALIDATION_FAILED",
      fieldErrors: { name: [issue({ code: "validation.minLength", params: { min: 3 } })] },
    });

    expect(getErrorMessage(error, english)).toBe("Must be at least 3 characters");
  });

  it("translates the error code with its params when there are no issues", () => {
    const error = new ApiError("Quantity is over the limit", {
      status: 400,
      code: "CART_QUANTITY_LIMIT",
      params: { max: 20 },
    });

    expect(getErrorMessage(error, english)).toBe("You can add at most 20 of each pizza.");
  });

  it("translates the error code in German", () => {
    const error = new ApiError("Invalid email or password", {
      status: 401,
      code: "AUTH_INVALID_CREDENTIALS",
    });

    expect(getErrorMessage(error, german)).toBe("E-Mail-Adresse oder Passwort ist falsch");
  });

  it("translates the network error", () => {
    const error = new ApiError("Network Error", { status: undefined, code: "NETWORK_ERROR" });

    expect(getErrorMessage(error, english)).toBe(
      "Unable to reach the server. Check your connection and try again."
    );
  });

  it.each([
    ["an unknown code", new ApiError("Pizza oven is cold", { status: 500, code: "OVEN_COLD" })],
    ["no code", new ApiError("Pizza oven is cold", { status: 500 })],
  ])("uses the server message for %s", (_label, error) => {
    expect(getErrorMessage(error, english)).toBe("Pizza oven is cold");
  });

  it("uses the server message of an issue with an unknown code", () => {
    const error = new ApiError("Validation failed", {
      status: 400,
      fieldErrors: { name: [issue({ code: "", message: "Name is odd" })] },
    });

    expect(getErrorMessage(error, english)).toBe("Name is odd");
  });

  it.each([
    ["an ApiError without code or message", new ApiError("", { status: 502 })],
    ["an empty Error", new Error("")],
    ["a non-error value", "oops"],
  ])("falls back to the generic text for %s", (_label, error) => {
    expect(getErrorMessage(error, english)).toBe(FALLBACK);
  });

  it("keeps the message of a plain Error", () => {
    expect(getErrorMessage(new Error("Pizza id is required"), english)).toBe(
      "Pizza id is required"
    );
  });
});

describe("getFirstFieldErrors", () => {
  it("translates the first issue of the requested fields only", () => {
    const error = new ApiError("Validation failed", {
      status: 400,
      fieldErrors: {
        email: [issue({ code: "validation.emailInvalid" }), issue()],
        role: [issue({ code: "validation.invalidOption", params: { options: "user, admin" } })],
      },
    });

    expect(getFirstFieldErrors(error, ["email", "password"], english)).toEqual({
      email: "Please enter a valid email",
    });
  });

  it("translates params in German", () => {
    const error = new ApiError("Validation failed", {
      status: 400,
      fieldErrors: { name: [issue({ code: "validation.maxLength", params: { max: 100 } })] },
    });

    expect(getFirstFieldErrors(error, ["name"], german)).toEqual({
      name: "Darf höchstens 100 Zeichen lang sein",
    });
  });

  it("returns an empty object for errors without field errors", () => {
    expect(getFirstFieldErrors(new Error("boom"), ["email"], english)).toEqual({});
  });
});

describe("isEmailNotVerifiedError", () => {
  it("recognises the email-not-verified code", () => {
    const error = new ApiError("Email is not verified", {
      status: 403,
      code: "AUTH_EMAIL_NOT_VERIFIED",
    });

    expect(isEmailNotVerifiedError(error)).toBe(true);
  });

  it.each([
    [
      "another 403 code",
      new ApiError("Forbidden", { status: 403, code: "AUTH_INSUFFICIENT_PERMISSIONS" }),
    ],
    ["a 403 without a code", new ApiError("Email is not verified", { status: 403 })],
    ["a plain Error", new Error("Email is not verified")],
  ])("ignores %s", (_label, error) => {
    expect(isEmailNotVerifiedError(error)).toBe(false);
  });
});

describe("isNotFoundError", () => {
  it.each([400, 404])("treats a %i ApiError as not found", (status) => {
    expect(isNotFoundError(new ApiError("Failed", { status }))).toBe(true);
  });

  it.each([
    ["a server error", new ApiError("Failed", { status: 500 })],
    ["a network error", new ApiError("Network Error", { status: 0 })],
    ["a plain error", new Error("Failed")],
    ["no error", null],
  ])("does not treat %s as not found", (_label, error) => {
    expect(isNotFoundError(error)).toBe(false);
  });
});
