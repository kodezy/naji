import { type CreateExportInput, type ExportDto, exportSchema } from "@naji/schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { getLocale } from "@/shared/i18n/store";

const EXPORT_QUERY_KEY = ["export"] as const;
const EXPORT_URL = "/api/export";
const PENDING_POLL_MS = 15_000;

export const EXPORT_FILE_URL = `${EXPORT_URL}/file`;

export function useExport() {
  return useQuery({
    queryKey: EXPORT_QUERY_KEY,
    queryFn: async () => exportSchema.nullable().parse(await apiFetch<unknown>(EXPORT_URL)),
    refetchInterval: ({ state }) => (state.data?.status === "PENDING" ? PENDING_POLL_MS : false),
  });
}

export function useRequestExport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const input: CreateExportInput = { locale: getLocale() };

      return exportSchema.parse(await apiFetch<unknown>(EXPORT_URL, { method: "POST", body: JSON.stringify(input) }));
    },
    onSuccess: async (requested) => {
      await queryClient.cancelQueries({ queryKey: EXPORT_QUERY_KEY });
      queryClient.setQueryData<ExportDto | null>(EXPORT_QUERY_KEY, requested);
      void queryClient.invalidateQueries({ queryKey: EXPORT_QUERY_KEY });
    },
  });
}
