import {
  AxiosError,
  AxiosHeaders,
  type InternalAxiosRequestConfig,
  type RawAxiosResponseHeaders,
} from "axios";
import { describe, expect, it } from "vitest";

import { ApiError, NETWORK_ERROR_CODE, toApiError } from "@/services/errors";

const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;

const axiosHttpError = (status: number, data: unknown): AxiosError =>
  new AxiosError("Request failed", "ERR_BAD_REQUEST", config, null, {
    data,
    status,
    statusText: "",
    headers: {} as RawAxiosResponseHeaders,
    config,
  });

const axiosNetworkError = (): AxiosError =>
  new AxiosError("Network Error", "ERR_NETWORK", config, {});

const errorBody = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  statusCode: 404,
  code: "ORDER_NOT_FOUND",
  params: { orderId: "o-1" },
  message: 'Order with id "o-1" not found',
  timestamp: "2026-01-01T00:00:00.000Z",
  path: "/api/orders/o-1",
  ...overrides,
});

const validationBody = (overrides: Record<string, unknown> = {}): Record<string, unknown> =>
  errorBody({
    statusCode: 400,
    code: "VALIDATION_FAILED",
    params: undefined,
    message: "Validation failed",
    formErrors: [],
    fieldErrors: {},
    ...overrides,
  });

describe("toApiError", () => {
  it("reads the status, code, params and message of an error body", () => {
    const error = toApiError(axiosHttpError(404, errorBody()));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 404,
      code: "ORDER_NOT_FOUND",
      params: { orderId: "o-1" },
      message: 'Order with id "o-1" not found',
      formErrors: [],
      fieldErrors: {},
    });
  });

  it("gives a network error the network code and no status", () => {
    expect(toApiError(axiosNetworkError())).toMatchObject({
      status: undefined,
      code: NETWORK_ERROR_CODE,
      params: {},
      fieldErrors: {},
    });
  });

  it("drops params that are neither strings nor numbers", () => {
    const error = toApiError(
      axiosHttpError(404, errorBody({ params: { orderId: "o-1", count: 2, nested: { a: 1 } } }))
    );

    expect(error).toMatchObject({ params: { orderId: "o-1", count: 2 } });
  });

  it.each([new Error("boom"), "oops"])("returns a non-axios error unchanged: %o", (error) => {
    expect(toApiError(error)).toBe(error);
  });
});

describe("toApiError with a validation body", () => {
  it("keeps the form and field issues with their codes and params", () => {
    const error = toApiError(
      axiosHttpError(
        400,
        validationBody({
          formErrors: [{ code: "validation.passwordsMismatch", message: "Passwords do not match" }],
          fieldErrors: {
            name: [
              {
                code: "validation.maxLength",
                params: { max: 100 },
                message: "Name must be at most 100 characters",
              },
            ],
          },
        })
      )
    );

    expect(error).toMatchObject({
      status: 400,
      code: "VALIDATION_FAILED",
      formErrors: [{ code: "validation.passwordsMismatch", message: "Passwords do not match" }],
      fieldErrors: {
        name: [
          {
            code: "validation.maxLength",
            params: { max: 100 },
            message: "Name must be at most 100 characters",
          },
        ],
      },
    });
  });

  it("keeps only fields with issues", () => {
    const error = toApiError(
      axiosHttpError(
        400,
        validationBody({
          fieldErrors: {
            email: [{ code: "validation.emailInvalid", message: "Invalid email" }],
            password: undefined,
            name: [],
          },
        })
      )
    );

    expect(error).toMatchObject({
      fieldErrors: { email: [{ code: "validation.emailInvalid", message: "Invalid email" }] },
    });
  });

  it("reads plain string issues from an old body as issues without a code", () => {
    const error = toApiError(
      axiosHttpError(400, { formErrors: ["Bad form"], fieldErrors: { email: ["Invalid email"] } })
    );

    expect(error).toMatchObject({
      code: undefined,
      formErrors: [{ code: "", message: "Bad form" }],
      fieldErrors: { email: [{ code: "", message: "Invalid email" }] },
    });
  });
});

describe("toApiError with an old or unexpected body", () => {
  it.each([
    [{ statusCode: 404, message: "Pizza not found" }, "Pizza not found"],
    [{ statusCode: 400, message: ["a is bad", "b is bad"] }, "a is bad, b is bad"],
    [{ statusCode: 500, message: "" }, ""],
    ["<html>Bad Gateway</html>", ""],
  ])("reads the message without a code %#", (body, expected) => {
    expect(toApiError(axiosHttpError(502, body))).toMatchObject({
      status: 502,
      code: undefined,
      message: expected,
      fieldErrors: {},
    });
  });
});
