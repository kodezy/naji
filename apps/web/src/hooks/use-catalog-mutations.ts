import { useMutation, useQueryClient } from "@tanstack/react-query";

import { CATALOG_PATHS, CATALOG_SCHEMAS, type CatalogItem, type CatalogResource } from "@/hooks/use-catalog";
import { apiFetch } from "@/shared/api/client";

const RELATED_KEYS = ["transactions", "performance", "inventory"] as const;

const DEPENDENT_RESOURCES: Partial<Record<CatalogResource, CatalogResource[]>> = {
  games: ["servers", "assets", "categories", "serviceTypes", "services"],
  assets: ["categories"],
  services: ["serviceTypes"],
  customers: ["communities"],
  communities: ["customers"],
};

export function useCreateCatalogItem<R extends CatalogResource>(resource: R) {
  const invalidate = useInvalidateCatalog(resource);

  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      parseItem(
        resource,
        await apiFetch<unknown>(`/api/${CATALOG_PATHS[resource]}`, { method: "POST", body: JSON.stringify(body) }),
      ),
    onSuccess: invalidate,
  });
}

export function useUpdateCatalogItem<R extends CatalogResource>(resource: R) {
  const invalidate = useInvalidateCatalog(resource);

  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      parseItem(
        resource,
        await apiFetch<unknown>(`/api/${CATALOG_PATHS[resource]}/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useDeleteCatalogItem(resource: Exclude<CatalogResource, "customers">) {
  const invalidate = useInvalidateCatalog(resource);

  return useMutation({
    mutationFn: (id: string) => apiFetch<undefined>(`/api/${CATALOG_PATHS[resource]}/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}

function parseItem<R extends CatalogResource>(resource: R, body: unknown): CatalogItem<R> {
  return CATALOG_SCHEMAS[resource].parse(body) as CatalogItem<R>;
}

function useInvalidateCatalog(resource: CatalogResource) {
  const queryClient = useQueryClient();

  return () =>
    Promise.all(
      [resource, ...(DEPENDENT_RESOURCES[resource] ?? []), ...RELATED_KEYS].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
}
