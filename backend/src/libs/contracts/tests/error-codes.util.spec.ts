import { describe, it, expect } from "@jest/globals";
import { ERROR_CODES } from "../error-codes.constant.ts";
import { isErrorCode } from "../error-codes.util.ts";

describe("isErrorCode", () => {
  it("accepts a known code", () => {
    expect(isErrorCode(ERROR_CODES.ORDER_NOT_FOUND)).toBe(true);
  });

  it.each([
    ["an unknown string", "NOPE"],
    ["a number", 404],
    ["undefined", undefined],
  ])("rejects %s", (_label, value) => {
    expect(isErrorCode(value)).toBe(false);
  });
});
