import { describe, expect, it } from "vitest";
import { z } from "zod";

import { zodResolver } from "../zod-resolver";

describe("zodResolver", () => {
  it("stores the i18n identifier for a custom schema issue", async () => {
    const resolver = zodResolver(
      z.object({
        total: z.string().refine((value) => Number(value) > 0, {
          message: "Enter an amount above zero, like 1,234.56",
          params: { i18n: "enterAmountAboveZero" },
        }),
      }),
    );
    const result = await resolver({ total: "0" }, undefined, {
      fields: {},
      shouldUseNativeValidation: false,
    } as never);

    expect(result.errors).toMatchObject({ total: { message: "enterAmountAboveZero" } });
  });
});
