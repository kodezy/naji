import type { ReactNode } from "react";
import { toast } from "sonner";

const ERROR_DURATION_MS = 8000;
const ACTION_DURATION_MS = 15_000;

export function notifyError(message: string) {
  return toast.error(message, { duration: ERROR_DURATION_MS });
}

export function notifySuccess(message: string, { action }: { action?: ReactNode } = {}) {
  return toast.success(message, action ? { action, duration: ACTION_DURATION_MS } : undefined);
}
