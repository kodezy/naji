import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Response } from "express";
import { MulterError } from "multer";

import { AppError, invalidMedia, rateLimited } from "./app-error.js";

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof AppError) {
      send(response, exception);
      return;
    }

    if (isUploadTooLarge(exception)) {
      send(response, invalidMedia());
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
  if (exception instanceof MulterError) {
    return exception.code === "LIMIT_FILE_SIZE";
  }

  return exception instanceof HttpException && exception.getStatus() === 413 && exception.message === "File too large";
}
