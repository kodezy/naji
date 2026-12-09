import type { UseFormProps } from "react-hook-form";

export const zodFormTiming = {
  mode: "onTouched",
  reValidateMode: "onChange",
} as const satisfies Pick<UseFormProps, "mode" | "reValidateMode">;
