import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Response } from "express";

import { type AppError, invalidMedia, rateLimited } from "./app-error.js";
import { toAppError } from "./to-app-error.js";

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    const known = toAppError(exception);

    if (known) {
      send(response, known);
      return;
    }

    if (isUploadTooLarge(exception)) {
      send(response, invalidMedia("too-large"));
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();

      if (status === HttpStatus.TOO_MANY_REQUESTS) {
        send(response, rateLimited());
        return;
      }

      response.status(status).json({ code: HttpStatus[status] ?? "HTTP_ERROR", message: exception.message });
      return;
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    response.status(500).json({ code: "INTERNAL_ERROR", message: "Unexpected error" });
  }
}

function send(response: Response, { status, code, message, details }: AppError): void {
  response.status(status).json(details === undefined ? { code, message } : { code, message, details });
}

function isUploadTooLarge(exception: unknown): boolean {
  return exception instanceof HttpException && exception.getStatus() === 413 && exception.message === "File too large";
}
