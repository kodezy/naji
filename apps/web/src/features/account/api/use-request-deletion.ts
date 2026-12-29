import { LOCALE_HEADER } from "@naji/schemas";
import { useMutation } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { getLocale } from "@/shared/i18n/store";

export function useRequestDeletion() {
  return useMutation({
    mutationFn: () =>
      apiFetch<undefined>("/api/me/deletion-request", {
        method: "POST",
        headers: { [LOCALE_HEADER]: getLocale() },
        body: "{}",
      }),
  });
}
