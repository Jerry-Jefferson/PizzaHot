import { describe, it, expect } from "@jest/globals";
import { BadRequestException, HttpException, HttpStatus, NotFoundException } from "@nestjs/common";
import { ERROR_CODES } from "../../contracts/index.ts";
import { DomainException } from "../../errors/index.ts";
import { buildRpcErrorPayload, isRpcErrorPayload, toHttpException } from "../rpc-error.ts";

describe("isRpcErrorPayload", () => {
  it("recognises a payload this system produced", () => {
    expect(isRpcErrorPayload({ __rpc: true, status: 404, message: "gone", error: "E" })).toBe(true);
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["a string", "boom"],
    ["an object without the marker", { status: 404 }],
    ["a marker without a numeric status", { __rpc: true, status: "404" }],
  ])("rejects %s", (_label, value) => {
    expect(isRpcErrorPayload(value)).toBe(false);
  });
});

describe("buildRpcErrorPayload", () => {
  it("keeps the code, params and message of a DomainException", () => {
    const exception = new DomainException(
      HttpStatus.NOT_FOUND,
      ERROR_CODES.ORDER_NOT_FOUND,
      'Order with id "o1" not found',
      { orderId: "o1" }
    );

    expect(buildRpcErrorPayload(exception)).toEqual({
      __rpc: true,
      status: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.ORDER_NOT_FOUND,
      params: { orderId: "o1" },
      message: 'Order with id "o1" not found',
      error: "DomainException",
    });
  });

  it("derives the code of a plain HttpException from its status", () => {
    expect(buildRpcErrorPayload(new NotFoundException("Pizza not found"))).toEqual({
      __rpc: true,
      status: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: "Pizza not found",
      error: "NotFoundException",
    });
  });

  it("joins a list of validation messages into one line", () => {
    const payload = buildRpcErrorPayload(new BadRequestException(["name required", "price > 0"]));

    expect(payload.message).toBe("name required, price > 0");
    expect(payload.status).toBe(HttpStatus.BAD_REQUEST);
  });

  it("handles an HttpException whose response is a plain string", () => {
    const payload = buildRpcErrorPayload(new HttpException("teapot", HttpStatus.I_AM_A_TEAPOT));

    expect(payload).toMatchObject({ status: HttpStatus.I_AM_A_TEAPOT, message: "teapot" });
  });

  it("hides the detail of an unexpected error", () => {
    expect(buildRpcErrorPayload(new TypeError("cannot read property of undefined"))).toEqual({
      __rpc: true,
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Internal server error",
      error: "TypeError",
    });
  });

  it("copes with something thrown that is not an Error", () => {
    expect(buildRpcErrorPayload("just a string")).toMatchObject({ error: "UnknownError" });
  });
});

describe("toHttpException", () => {
  it("restores the original status, code and params on the caller's side", () => {
    const exception = toHttpException({
      __rpc: true,
      status: 400,
      code: ERROR_CODES.CART_QUANTITY_LIMIT,
      params: { max: 10 },
      message: "Quantity cannot exceed 10",
      error: "DomainException",
    });

    expect(exception.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(exception.getResponse()).toEqual({
      statusCode: HttpStatus.BAD_REQUEST,
      code: ERROR_CODES.CART_QUANTITY_LIMIT,
      params: { max: 10 },
      message: "Quantity cannot exceed 10",
    });
  });

  it("derives the code from the status when the payload has an unknown one", () => {
    const exception = toHttpException({
      __rpc: true,
      status: 409,
      code: "SOMETHING_ELSE",
      message: "Already exists",
      error: "ConflictException",
    });

    expect(exception).toMatchObject({ code: ERROR_CODES.CONFLICT, message: "Already exists" });
  });

  it.each(["TimeoutError", "EmptyError"])("turns %s into 504", (name) => {
    const error = new Error("no answer");
    error.name = name;

    const exception = toHttpException(error);

    expect(exception.getStatus()).toBe(HttpStatus.GATEWAY_TIMEOUT);
    expect(exception).toMatchObject({ code: ERROR_CODES.UPSTREAM_TIMEOUT });
    expect(exception.message).toBe("Upstream service did not respond in time");
  });

  it("falls back to 503 for anything else", () => {
    const exception = toHttpException(new Error("socket closed"));

    expect(exception.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(exception).toMatchObject({ code: ERROR_CODES.UPSTREAM_UNAVAILABLE });
    expect(exception.message).toBe("Upstream service is unavailable");
  });
});
