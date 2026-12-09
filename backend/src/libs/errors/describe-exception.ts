import { HttpException, HttpStatus } from "@nestjs/common";
import {
  ERROR_CODES,
  type ErrorCode,
  type ErrorParams,
} from "../contracts/error-codes.constant.ts";
import { DomainException } from "./domain.exception.ts";

export const INTERNAL_ERROR_MESSAGE = "Internal server error";

export interface ExceptionDescription {
  status: number;
  code: ErrorCode;
  params?: ErrorParams;
  message: string;
  errorType: string;
}

const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: ERROR_CODES.BAD_REQUEST,
  [HttpStatus.UNAUTHORIZED]: ERROR_CODES.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ERROR_CODES.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: ERROR_CODES.NOT_FOUND,
  [HttpStatus.CONFLICT]: ERROR_CODES.CONFLICT,
  [HttpStatus.PAYLOAD_TOO_LARGE]: ERROR_CODES.PAYLOAD_TOO_LARGE,
  [HttpStatus.TOO_MANY_REQUESTS]: ERROR_CODES.TOO_MANY_REQUESTS,
  [HttpStatus.SERVICE_UNAVAILABLE]: ERROR_CODES.UPSTREAM_UNAVAILABLE,
  [HttpStatus.GATEWAY_TIMEOUT]: ERROR_CODES.UPSTREAM_TIMEOUT,
};

const KNOWN_ERROR_CODES: ReadonlySet<string> = new Set(Object.values(ERROR_CODES));

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && KNOWN_ERROR_CODES.has(value);
}

export function codeForStatus(status: number): ErrorCode {
  const code = CODE_BY_STATUS[status];
  if (code) {
    return code;
  }
  return status >= 500 ? ERROR_CODES.INTERNAL_ERROR : ERROR_CODES.BAD_REQUEST;
}

function readHttpMessage(exception: HttpException): string {
  const response = exception.getResponse();
  if (typeof response === "string") {
    return response;
  }
  const { message } = response as { message?: unknown };
  if (Array.isArray(message)) {
    return message.join(", ");
  }
  return typeof message === "string" ? message : exception.message;
}

export function describeException(exception: unknown): ExceptionDescription {
  if (exception instanceof DomainException) {
    return {
      status: exception.getStatus(),
      code: exception.code,
      ...(exception.params && { params: exception.params }),
      message: readHttpMessage(exception),
      errorType: exception.name,
    };
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    return {
      status,
      code: codeForStatus(status),
      message: readHttpMessage(exception),
      errorType: exception.name,
    };
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    code: ERROR_CODES.INTERNAL_ERROR,
    message: exception instanceof Error ? exception.message : INTERNAL_ERROR_MESSAGE,
    errorType: exception instanceof Error ? exception.name : "UnknownError",
  };
}
