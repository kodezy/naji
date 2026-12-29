import type {
  CreateAccountInput,
  CreateAssetInput,
  CreateCategoryInput,
  CreateCommunityInput,
  CreateCustomerInput,
  CreateGameInput,
  CreateServerInput,
  CreateServiceCategoryInput,
  CreateServiceInput,
  UpdateAccountInput,
  UpdateAssetInput,
  UpdateCategoryInput,
  UpdateCommunityInput,
  UpdateCustomerInput,
  UpdateGameInput,
  UpdateServerInput,
  UpdateServiceCategoryInput,
  UpdateServiceInput,
} from "@naji/schemas";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import {
  COLLECTION_PATHS,
  COLLECTION_SCHEMAS,
  type CollectionItem,
  type CollectionResource,
} from "@/shared/api/use-collections";

type CollectionInputs = {
  games: { create: CreateGameInput; update: UpdateGameInput };
  accounts: { create: CreateAccountInput; update: UpdateAccountInput };
  servers: { create: CreateServerInput; update: UpdateServerInput };
  categories: { create: CreateCategoryInput; update: UpdateCategoryInput };
  assets: { create: CreateAssetInput; update: UpdateAssetInput };
  services: { create: CreateServiceInput; update: UpdateServiceInput };
  customers: { create: CreateCustomerInput; update: UpdateCustomerInput };
  communities: { create: CreateCommunityInput; update: UpdateCommunityInput };
  serviceCategories: { create: CreateServiceCategoryInput; update: UpdateServiceCategoryInput };
};

const RELATED_KEYS = ["transactions", "performance", "inventory"] as const;

const DEPENDENT_RESOURCES: Partial<Record<CollectionResource, CollectionResource[]>> = {
  games: ["servers", "assets", "categories", "serviceCategories", "services"],
  assets: ["categories"],
  services: ["serviceCategories"],
  customers: ["communities"],
  communities: ["customers"],
};

export function useCreateCollectionItem<R extends CollectionResource>(resource: R) {
  const invalidate = useInvalidateCollection(resource);

  return useMutation({
    mutationFn: async (body: CollectionInputs[R]["create"]) =>
      parseItem(
        resource,
        await apiFetch<unknown>(`/api/${COLLECTION_PATHS[resource]}`, { method: "POST", body: JSON.stringify(body) }),
      ),
    onSuccess: invalidate,
  });
}

export function useUpdateCollectionItem<R extends CollectionResource>(resource: R) {
  const invalidate = useInvalidateCollection(resource);

  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: CollectionInputs[R]["update"] }) =>
      parseItem(
        resource,
        await apiFetch<unknown>(`/api/${COLLECTION_PATHS[resource]}/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useDeleteCollectionItem(resource: Exclude<CollectionResource, "customers">) {
  const invalidate = useInvalidateCollection(resource);

  return useMutation({
    mutationFn: (id: string) => apiFetch<undefined>(`/api/${COLLECTION_PATHS[resource]}/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}

function parseItem<R extends CollectionResource>(resource: R, body: unknown): CollectionItem<R> {
  return COLLECTION_SCHEMAS[resource].parse(body) as CollectionItem<R>;
}

function useInvalidateCollection(resource: CollectionResource) {
  const queryClient = useQueryClient();

  return () =>
    Promise.all(
      [resource, ...(DEPENDENT_RESOURCES[resource] ?? []), ...RELATED_KEYS].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
}
