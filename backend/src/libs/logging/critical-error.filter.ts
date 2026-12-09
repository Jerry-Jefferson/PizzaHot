import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Injectable,
  Logger,
} from "@nestjs/common";
import { Inject } from "@nestjs/common";
import type { Response } from "express";
import { EVENTS } from "../contracts/patterns.constant.ts";
import type { CriticalErrorEvent } from "../contracts/events.types.ts";
import { EVENTS_CLIENT } from "../messaging/tokens.constant.ts";
import type { EventPublisher } from "../messaging/message-client.types.ts";
import type { LoggedRequest } from "./logged-request.types.ts";
import { describeException, DomainException, INTERNAL_ERROR_MESSAGE } from "../errors/index.ts";

@Injectable()
@Catch()
export class CriticalErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(CriticalErrorFilter.name);

  constructor(
    @Inject(EVENTS_CLIENT)
    private readonly events: EventPublisher
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<LoggedRequest>();

    const { status, code, params, message, errorType } = describeException(exception);

    const is5xx = status >= 500;

    if (is5xx) {
      const event: CriticalErrorEvent = {
        message,
        statusCode: status,
        method: request?.method ?? "HTTP",
        path: request?.url || "N/A",
        errorType,
        timestamp: new Date().toISOString(),
      };

      try {
        this.events.emit(EVENTS.criticalError, event);
      } catch (error) {
        this.logger.error(`Failed to publish critical error alert: ${String(error)}`);
      }
    }

    const reqMethod = request?.method ?? "HTTP";
    const reqUrl = request?.url ?? "N/A";
    const stack = exception instanceof Error ? exception.stack : undefined;

    if (!request?.errorLogged) {
      if (request) {
        request.errorLogged = true;
      }
      this.logger.error(
        {
          message: `[${reqMethod}] ${reqUrl} ${status} - ${message}`,
          statusCode: status,
          method: reqMethod,
          path: reqUrl,
          errorType,
        },
        stack,
        CriticalErrorFilter.name
      );
    }

    const details = exception instanceof DomainException ? exception.getResponse() : undefined;

    response.status(status).json({
      ...details,
      statusCode: status,
      code,
      ...(params && { params }),
      message: exception instanceof HttpException ? message : INTERNAL_ERROR_MESSAGE,
      timestamp: new Date().toISOString(),
      path: request?.url,
    });
  }
}
