import { describe, it, expect } from "@jest/globals";
import { ConflictException, HttpException, HttpStatus } from "@nestjs/common";
import { ERROR_CODES } from "../../contracts/index.ts";
import {
  codeForStatus,
  describeException,
  DomainException,
  isErrorCode,
  ValidationException,
} from "../index.ts";

describe("DomainException", () => {
  it("answers with the status, code, message and params", () => {
    const exception = new DomainException(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.CART_QUANTITY_LIMIT,
      "Quantity cannot exceed 10",
      { max: 10 }
    );

    expect(exception.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(exception.code).toBe(ERROR_CODES.CART_QUANTITY_LIMIT);
    expect(exception.params).toEqual({ max: 10 });
    expect(exception.getResponse()).toEqual({
      statusCode: HttpStatus.BAD_REQUEST,
      code: ERROR_CODES.CART_QUANTITY_LIMIT,
      message: "Quantity cannot exceed 10",
      params: { max: 10 },
    });
  });

  it("leaves params out of the body when there are none", () => {
    const exception = new DomainException(
      HttpStatus.NOT_FOUND,
      ERROR_CODES.PIZZA_NOT_FOUND,
      "Pizza not found"
    );

    expect(exception.getResponse()).not.toHaveProperty("params");
  });
});

describe("ValidationException", () => {
  it("adds the form and field issues to the body", () => {
    const exception = new ValidationException([], {
      name: [{ code: "validation.required", message: "Name cannot be empty" }],
    });

    expect(exception.getResponse()).toEqual({
      statusCode: HttpStatus.BAD_REQUEST,
      code: ERROR_CODES.VALIDATION_FAILED,
      message: "Validation failed",
      formErrors: [],
      fieldErrors: { name: [{ code: "validation.required", message: "Name cannot be empty" }] },
    });
  });
});

describe("codeForStatus", () => {
  it.each([
    [HttpStatus.BAD_REQUEST, ERROR_CODES.BAD_REQUEST],
    [HttpStatus.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED],
    [HttpStatus.FORBIDDEN, ERROR_CODES.FORBIDDEN],
    [HttpStatus.NOT_FOUND, ERROR_CODES.NOT_FOUND],
    [HttpStatus.CONFLICT, ERROR_CODES.CONFLICT],
    [HttpStatus.PAYLOAD_TOO_LARGE, ERROR_CODES.PAYLOAD_TOO_LARGE],
    [HttpStatus.TOO_MANY_REQUESTS, ERROR_CODES.TOO_MANY_REQUESTS],
    [HttpStatus.SERVICE_UNAVAILABLE, ERROR_CODES.UPSTREAM_UNAVAILABLE],
    [HttpStatus.GATEWAY_TIMEOUT, ERROR_CODES.UPSTREAM_TIMEOUT],
    [HttpStatus.INTERNAL_SERVER_ERROR, ERROR_CODES.INTERNAL_ERROR],
    [HttpStatus.BAD_GATEWAY, ERROR_CODES.INTERNAL_ERROR],
    [HttpStatus.METHOD_NOT_ALLOWED, ERROR_CODES.BAD_REQUEST],
  ])("maps %i to %s", (status, code) => {
    expect(codeForStatus(status)).toBe(code);
  });
});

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

describe("describeException", () => {
  it("describes a DomainException by its own code and params", () => {
    const exception = new DomainException(
      HttpStatus.NOT_FOUND,
      ERROR_CODES.USER_NOT_FOUND,
      'User with id "u1" not found',
      { userId: "u1" }
    );

    expect(describeException(exception)).toEqual({
      status: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.USER_NOT_FOUND,
      params: { userId: "u1" },
      message: 'User with id "u1" not found',
      errorType: "DomainException",
    });
  });

  it("derives the code of a plain HttpException from its status", () => {
    expect(describeException(new ConflictException("Already exists"))).toEqual({
      status: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: "Already exists",
      errorType: "ConflictException",
    });
  });

  it("joins a list of messages into one line", () => {
    const exception = new HttpException({ message: ["a", "b"] }, HttpStatus.BAD_REQUEST);

    expect(describeException(exception).message).toBe("a, b");
  });

  it("falls back to the exception message when the body has none", () => {
    const exception = new HttpException({ reason: "x" }, HttpStatus.BAD_REQUEST);

    expect(describeException(exception).message).toBe(exception.message);
  });

  it("describes any other error as an internal error, keeping its message for logs", () => {
    expect(describeException(new TypeError("boom"))).toEqual({
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "boom",
      errorType: "TypeError",
    });
  });

  it("copes with something thrown that is not an Error", () => {
    expect(describeException("just a string")).toMatchObject({
      message: "Internal server error",
      errorType: "UnknownError",
    });
  });
});
