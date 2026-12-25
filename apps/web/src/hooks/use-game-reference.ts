import { linkedGameSchema } from "@naji/schemas";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

const LINKED_KEYS = ["games", "servers", "categories", "assets", "serviceTypes", "services"] as const;

export function useLinkGame(id: string) {
  const invalidate = useInvalidateLinks();

  return useMutation({
    mutationFn: async (referenceGameId: string) =>
      linkedGameSchema.parse(
        await apiFetch<unknown>(`/api/games/${id}/reference`, {
          method: "PUT",
          body: JSON.stringify({ gameId: referenceGameId }),
        }),
      ),
    onSettled: invalidate,
  });
}

export function useUnlinkGame(id: string) {
  const invalidate = useInvalidateLinks();

  return useMutation({
    mutationFn: () => apiFetch<undefined>(`/api/games/${id}/reference`, { method: "DELETE" }),
    onSettled: invalidate,
  });
}

function useInvalidateLinks() {
  const queryClient = useQueryClient();

  return () => Promise.all(LINKED_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}
