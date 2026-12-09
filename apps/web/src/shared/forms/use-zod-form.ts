import { type FieldValues, type UseFormProps, useForm } from "react-hook-form";

import { zodFormTiming } from "@/shared/forms/zod-form-timing";

export function useZodForm<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TTransformedValues extends FieldValues | undefined = TFieldValues,
>(props: UseFormProps<TFieldValues, TContext, TTransformedValues>) {
  return useForm<TFieldValues, TContext, TTransformedValues>({
    ...zodFormTiming,
    ...props,
  });
}
