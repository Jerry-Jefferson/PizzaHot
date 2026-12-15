import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent, nextTick } from "vue";

import { useSignUpForm } from "@/composables/auth/useSignUpForm";
import { ApiError } from "@/services/errors";
import type { SignUpFormValues } from "@/types/auth.types";
import type { FieldErrors } from "@/types/form.types";

const VALID: SignUpFormValues = {
  name: "Mario",
  surname: "Rossi",
  email: "mario@x.io",
  password: "Secret1!",
  confirmPassword: "Secret1!",
};

function setup(values: Partial<SignUpFormValues> = {}) {
  let result!: ReturnType<typeof useSignUpForm>;
  mount(
    defineComponent({
      setup: () => {
        result = useSignUpForm();
        return () => null;
      },
    })
  );
  Object.assign(result.form, VALID, values);
  return result;
}

const httpError = (
  status: number,
  code?: string,
  message = "Failed",
  fieldErrors: FieldErrors = {}
): ApiError => new ApiError(message, { status, code, fieldErrors });

describe("useSignUpForm", () => {
  it("accepts a valid form", async () => {
    const form = setup();

    await expect(form.validate()).resolves.toBe(true);
    expect(form.errors.value).toEqual({});
  });

  it.each([
    ["Sh1!abc", "Password must be at least 8 characters"],
    [`Aa1!${"a".repeat(69)}`, "Password must be at most 72 characters"],
    ["secret1!", "Password must contain at least one uppercase letter"],
    ["SECRET1!", "Password must contain at least one lowercase letter"],
    ["Secret!!", "Password must contain at least one digit"],
    ["Secret12", "Password must contain at least one special character"],
  ])("rejects the password %s with the first unmet rule", async (password, message) => {
    const form = setup({ password, confirmPassword: password });

    await expect(form.validate()).resolves.toBe(false);
    expect(form.errors.value.password).toBe(message);
  });

  it("reports the earliest unmet password rule first", async () => {
    const form = setup({ password: "abc", confirmPassword: "abc" });

    await form.validate();

    expect(form.errors.value.password).toBe("Password must be at least 8 characters");
  });

  it("rejects a mismatched confirmation", async () => {
    const form = setup({ confirmPassword: "Secret2!" });

    await expect(form.validate()).resolves.toBe(false);
    expect(form.errors.value.confirmPassword).toBe("Passwords do not match");
  });

  it.each([
    [{ name: "  " }, "name", "First name is required"],
    [{ surname: "" }, "surname", "Last name is required"],
    [{ name: "a".repeat(101) }, "name", "First name must be at most 100 characters"],
    [{ email: "mario" }, "email", "Please enter a valid email"],
    [{ confirmPassword: "" }, "confirmPassword", "Please confirm your password"],
  ] as const)("rejects %o", async (values, field, message) => {
    const form = setup(values);

    await expect(form.validate()).resolves.toBe(false);
    expect(form.errors.value[field]).toBe(message);
  });

  it("allows a 100-character name after trimming", async () => {
    const form = setup({ name: ` ${"a".repeat(100)} ` });

    await expect(form.validate()).resolves.toBe(true);
  });

  it("points at the first invalid field in form order", async () => {
    const form = setup({ email: "bad", confirmPassword: "nope" });

    await form.validate();

    expect(form.firstInvalidField.value).toBe("email");
  });

  it("builds a trimmed payload", () => {
    const form = setup({ name: " Mario ", surname: " Rossi ", email: " mario@x.io " });

    expect(form.toPayload()).toEqual(VALID);
  });

  it("maps a taken email onto the email field until the email changes", async () => {
    const form = setup();

    form.applyServerError(httpError(409, "USER_EMAIL_TAKEN", "exists"));

    expect(form.errors.value.email).toBe("An account with this email already exists");
    expect(form.firstInvalidField.value).toBe("email");
    expect(form.formError.value).toBeNull();

    form.form.email = "luigi@x.io";
    await nextTick();

    expect(form.errors.value.email).toBeUndefined();
  });

  it("maps server field errors onto the fields", () => {
    const form = setup();

    form.applyServerError(
      httpError(400, "VALIDATION_FAILED", "Validation failed", {
        password: [{ code: "validation.password.digit", message: "Too weak" }],
        other: [{ code: "validation.invalid", message: "x" }],
      })
    );

    expect(form.errors.value).toEqual({ password: "Password must contain at least one digit" });
  });

  it("shows the throttle message when there are too many requests", () => {
    const form = setup();

    form.applyServerError(httpError(429, "TOO_MANY_REQUESTS"));

    expect(form.formError.value).toBe("Too many attempts, try again in a minute");
  });

  it("clears server errors on the next validation", async () => {
    const form = setup();
    form.applyServerError(httpError(500, undefined, "Boom"));
    expect(form.formError.value).toBe("Boom");

    await form.validate();

    expect(form.formError.value).toBeNull();
  });
});
