import { describe, expect, it } from "vitest";
import { z } from "zod";

import { AppError } from "../app-error.js";
import { ZodValidationPipe } from "../zod-validation.pipe.js";

describe("ZodValidationPipe", () => {
  const pipe = new ZodValidationPipe(z.object({ name: z.string() }));

  it("returns the parsed value when valid", () => {
    expect(pipe.transform({ name: "x" })).toEqual({ name: "x" });
  });

  it("throws a 400 AppError with issue details when invalid", () => {
    const error = (() => {
      try {
        pipe.transform({ name: 1 });
      } catch (caught) {
        return caught;
      }
    })();

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
    expect(Array.isArray((error as AppError).details)).toBe(true);
  });
});
