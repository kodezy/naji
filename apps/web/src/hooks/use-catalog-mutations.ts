import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

export type CatalogResource = "games" | "accounts" | "worlds" | "categories" | "assets" | "customers";

const RELATED_KEYS = ["transactions", "stocks", "dashboard"] as const;

function useInvalidateCatalog(resource: CatalogResource) {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([resource, ...RELATED_KEYS].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}

export function useCreateCatalogItem(resource: CatalogResource) {
  const invalidate = useInvalidateCatalog(resource);

  return useMutation({
    mutationFn: (body: Record<string, string>) =>
      apiFetch<unknown>(`/api/${resource}`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: invalidate,
  });
}

export function useUpdateCatalogItem(resource: CatalogResource) {
  const invalidate = useInvalidateCatalog(resource);

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, string | null> }) =>
      apiFetch<unknown>(`/api/${resource}/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: invalidate,
  });
}

export function useDeleteCatalogItem(resource: CatalogResource) {
  const invalidate = useInvalidateCatalog(resource);

  return useMutation({
    mutationFn: (id: string) => apiFetch<undefined>(`/api/${resource}/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}

export function useSetCurrency(gameId: string) {
  const invalidate = useInvalidateCatalog("games");

  return useMutation({
    mutationFn: (assetId: string) =>
      apiFetch<unknown>(`/api/games/${gameId}/currency`, { method: "PUT", body: JSON.stringify({ assetId }) }),
    onSuccess: invalidate,
  });
}
