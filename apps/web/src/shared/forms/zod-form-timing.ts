import type { UseFormProps } from "react-hook-form";

export const zodFormTiming = {
  mode: "onSubmit",
  reValidateMode: "onChange",
} as const satisfies Pick<UseFormProps, "mode" | "reValidateMode">;
