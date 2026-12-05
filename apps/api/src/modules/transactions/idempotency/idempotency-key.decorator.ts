import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";

import { AppError } from "../../../shared/http/app-error.js";

const keySchema = z.uuid();

export const IdempotencyKey = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const header = context.switchToHttp().getRequest<Request>().headers["idempotency-key"];
  const result = keySchema.safeParse(header);

  if (!result.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Idempotency-Key must be a UUID", result.error.issues);
  }

  return result.data;
});
