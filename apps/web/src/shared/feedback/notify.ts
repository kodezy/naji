import { toast } from "sonner";

const ERROR_DURATION_MS = 8000;

export function notifyError(message: string) {
  return toast.error(message, { duration: ERROR_DURATION_MS });
}

export function notifySuccess(message: string) {
  return toast.success(message);
}

export function dismissNotices() {
  toast.dismiss();
}
