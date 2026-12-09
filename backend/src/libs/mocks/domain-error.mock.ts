import type { HttpStatus } from "@nestjs/common";
import type { ErrorCode, ErrorParams } from "../contracts/error-codes.constant.ts";

export type DomainErrorShape = {
  status: HttpStatus;
  code: ErrorCode;
  params?: ErrorParams;
};

export function domainError(
  status: HttpStatus,
  code: ErrorCode,
  params?: ErrorParams
): DomainErrorShape {
  return params ? { status, code, params } : { status, code };
}
