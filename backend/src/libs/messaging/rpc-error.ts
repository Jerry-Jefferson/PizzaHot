import { HttpException, HttpStatus } from "@nestjs/common";
import {
  ERROR_CODES,
  type ErrorCode,
  type ErrorParams,
} from "../contracts/error-codes.constant.ts";
import { isErrorCode } from "../contracts/error-codes.util.ts";
import {
  codeForStatus,
  describeException,
  DomainException,
  INTERNAL_ERROR_MESSAGE,
} from "../errors/index.ts";

export interface RpcErrorPayload {
  __rpc: true;
  status: number;
  code: ErrorCode;
  params?: ErrorParams;
  message: string;
  error: string;
}

export function isRpcErrorPayload(value: unknown): value is RpcErrorPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { __rpc?: unknown }).__rpc === true &&
    typeof (value as { status?: unknown }).status === "number"
  );
}

export function buildRpcErrorPayload(exception: unknown): RpcErrorPayload {
  const { status, code, params, message, errorType } = describeException(exception);

  return {
    __rpc: true,
    status,
    code,
    ...(params && { params }),
    message: exception instanceof HttpException ? message : INTERNAL_ERROR_MESSAGE,
    error: errorType,
  };
}

export function toHttpException(error: unknown): HttpException {
  if (isRpcErrorPayload(error)) {
    const code = isErrorCode(error.code) ? error.code : codeForStatus(error.status);
    return new DomainException(error.status, code, error.message, error.params);
  }

  const name = error instanceof Error ? error.name : "";
  if (name === "TimeoutError" || name === "EmptyError") {
    return new DomainException(
      HttpStatus.GATEWAY_TIMEOUT,
      ERROR_CODES.UPSTREAM_TIMEOUT,
      "Upstream service did not respond in time"
    );
  }

  return new DomainException(
    HttpStatus.SERVICE_UNAVAILABLE,
    ERROR_CODES.UPSTREAM_UNAVAILABLE,
    "Upstream service is unavailable"
  );
}
