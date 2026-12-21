import { type DeleteGameWithRecordsInput, gameDeletionImpactSchema } from "@naji/schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useInvalidateLedger } from "@/hooks/use-transactions";
import { apiFetch } from "@/shared/api/client";

const CATALOG_KEYS = ["games", "accounts", "servers", "categories", "serviceTypes", "services", "communities"] as const;

export function useGameDeletionImpact(id: string) {
  return useQuery({
    queryKey: ["game-deletion-impact", id],
    queryFn: async ({ signal }) =>
      gameDeletionImpactSchema.parse(await apiFetch<unknown>(`/api/games/${id}/deletion-impact`, { signal })),
    gcTime: 0,
  });
}

export function useDeleteGameWithRecords() {
  const invalidateLedger = useInvalidateLedger();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, confirmation }: { id: string; confirmation: DeleteGameWithRecordsInput }) =>
      apiFetch<undefined>(`/api/games/${id}/delete-with-records`, {
        method: "POST",
        body: JSON.stringify(confirmation),
      }),
    onSettled: () =>
      Promise.all([
        invalidateLedger(),
        ...CATALOG_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ]),
  });
}
