import { toNestErrors, validateFieldsNatively } from "@hookform/resolvers";
import type { FieldError, FieldValues, Resolver } from "react-hook-form";
import type { z } from "zod";

function issueMessage(issue: { message: string; params?: { i18n?: unknown } }): string {
  return typeof issue.params?.i18n === "string" ? issue.params.i18n : issue.message;
}

export function zodResolver<Output extends FieldValues, Input extends FieldValues>(
  schema: z.ZodType<Output, Input>,
): Resolver<Input, unknown, Output> {
  return async (values, _context, options) => {
    const result = await schema.safeParseAsync(values);

    if (result.success) {
      if (options.shouldUseNativeValidation) {
        validateFieldsNatively({}, options);
      }

      return { values: result.data, errors: {} };
    }

    const errors: Record<string, FieldError> = Object.create(null);

    for (const issue of result.error.issues) {
      const path = issue.path.join(".");

      if (errors[path]) {
        continue;
      }

      errors[path] = { type: issue.code, message: issueMessage(issue) };
    }

    return { values: {}, errors: toNestErrors(errors, options) };
  };
}
