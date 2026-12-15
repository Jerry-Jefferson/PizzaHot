import { HttpException, HttpStatus } from "@nestjs/common";
import {
  ERROR_CODES,
  type ErrorCode,
  type ErrorParams,
  type ValidationIssue,
} from "../contracts/error-codes.constant.ts";

export interface DomainErrorBody {
  statusCode: number;
  code: ErrorCode;
  message: string;
  params?: ErrorParams;
}

export class DomainException extends HttpException {
  readonly code: ErrorCode;
  readonly params: ErrorParams | undefined;

  constructor(status: HttpStatus, code: ErrorCode, message: string, params?: ErrorParams) {
    const body: DomainErrorBody = { statusCode: status, code, message, ...(params && { params }) };
    super(body, status);
    this.code = code;
    this.params = params;
  }

  override getResponse(): DomainErrorBody {
    return super.getResponse() as DomainErrorBody;
  }
}

export class ValidationException extends DomainException {
  constructor(
    readonly formErrors: ValidationIssue[],
    readonly fieldErrors: Record<string, ValidationIssue[]>
  ) {
    super(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_FAILED, "Validation failed");
  }

  override getResponse(): DomainErrorBody & {
    formErrors: ValidationIssue[];
    fieldErrors: Record<string, ValidationIssue[]>;
  } {
    return {
      ...super.getResponse(),
      formErrors: this.formErrors,
      fieldErrors: this.fieldErrors,
    };
  }
}
