import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import {
  type ArgumentsHost,
  BadRequestException,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import type { EventPublisher } from "../../../libs/messaging/message-client.types.ts";
import { createHttpExecutionContext } from "../../../libs/mocks/http-context.mock.ts";
import { CriticalErrorFilter } from "../../../libs/logging/critical-error.filter.ts";
import { ERROR_CODES, EVENTS, VALIDATION_ISSUE_CODES } from "../../../libs/contracts/index.ts";
import { DomainException, ValidationException } from "../../../libs/errors/index.ts";

describe("CriticalErrorFilter", () => {
  let filter: CriticalErrorFilter;
  let mockEvents: { emit: jest.Mock<EventPublisher["emit"]> };
  let mockResponse: { status: jest.Mock<(code: number) => typeof mockResponse>; json: jest.Mock };
  let mockHost: ArgumentsHost;

  beforeEach(() => {
    mockEvents = { emit: jest.fn<EventPublisher["emit"]>() };
    mockResponse = {
      status: jest.fn<(code: number) => typeof mockResponse>(),
      json: jest.fn(),
    };
    mockResponse.status.mockReturnValue(mockResponse);

    mockHost = createHttpExecutionContext({ url: "/api/test" }, mockResponse);

    filter = new CriticalErrorFilter(mockEvents);
  });

  it("should trigger email notification for 5xx errors (InternalServerErrorException 500)", () => {
    const exception = new InternalServerErrorException("Database failure");

    filter.catch(exception, mockHost);

    expect(mockEvents.emit).toHaveBeenCalledWith(
      EVENTS.criticalError,
      expect.objectContaining({
        statusCode: 500,
        path: "/api/test",
        message: "Database failure",
      })
    );
    expect(mockResponse.status).toHaveBeenCalledWith(500);
  });

  it("should trigger email notification for an unhandled generic Error (500)", () => {
    const exception = new Error("Unexpected crash");

    filter.catch(exception, mockHost);

    expect(mockEvents.emit).toHaveBeenCalledWith(
      EVENTS.criticalError,
      expect.objectContaining({
        statusCode: 500,
        path: "/api/test",
        message: "Unexpected crash",
      })
    );
    expect(mockResponse.status).toHaveBeenCalledWith(500);
  });

  it("should NOT notify for 400 BadRequestException - a client mistake, not an outage", () => {
    const exception = new BadRequestException("Invalid input");

    filter.catch(exception, mockHost);

    expect(mockEvents.emit).not.toHaveBeenCalled();
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it("should NOT notify for 404 NotFoundException", () => {
    const exception = new NotFoundException("Resource not found");

    filter.catch(exception, mockHost);

    expect(mockEvents.emit).not.toHaveBeenCalled();
    expect(mockResponse.status).toHaveBeenCalledWith(404);
  });

  describe("response body", () => {
    it("sends the code, params and message of a DomainException", () => {
      const exception = new DomainException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.ORDER_NOT_FOUND,
        'Order with id "o1" not found',
        { orderId: "o1" }
      );

      filter.catch(exception, mockHost);

      expect(mockResponse.json).toHaveBeenCalledWith({
        statusCode: 404,
        code: ERROR_CODES.ORDER_NOT_FOUND,
        params: { orderId: "o1" },
        message: 'Order with id "o1" not found',
        timestamp: expect.any(String),
        path: "/api/test",
      });
    });

    it("keeps the form and field issues of a validation failure", () => {
      const issue = { code: VALIDATION_ISSUE_CODES.required, message: "Name cannot be empty" };
      const exception = new ValidationException([], { name: [issue] });

      filter.catch(exception, mockHost);

      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "Validation failed",
          formErrors: [],
          fieldErrors: { name: [issue] },
        })
      );
    });

    it("derives the code of a plain HttpException from its status", () => {
      filter.catch(new NotFoundException("Resource not found"), mockHost);

      expect(mockResponse.json).toHaveBeenCalledWith({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Resource not found",
        timestamp: expect.any(String),
        path: "/api/test",
      });
    });

    it("hides the detail of an unexpected error", () => {
      filter.catch(new Error("Unexpected crash"), mockHost);

      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 500,
          code: ERROR_CODES.INTERNAL_ERROR,
          message: "Internal server error",
        })
      );
    });
  });
});
