import type { PipeTransform } from "@nestjs/common";
import type { z } from "zod";

import { AppError } from "./app-error.js";

export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: z.ZodType) {}

  transform(value: unknown): unknown {
    const result = this.schema.safeParse(value);

    if (!result.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Invalid request", result.error.issues);
    }

    return result.data;
  }
}
