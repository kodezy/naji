import {
  type Account,
  type Asset,
  accountSchema,
  assetSchema,
  type Category,
  type Community,
  type Customer,
  categorySchema,
  communitySchema,
  customerSchema,
  type Game,
  gameSchema,
  type Server,
  type Service,
  type ServiceCategory,
  serverSchema,
  serviceCategorySchema,
  serviceSchema,
} from "@naji/schemas";
import { queryOptions, type UseQueryResult, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { z } from "zod";

import { apiFetch } from "@/shared/api/client";

export const COLLECTION_SCHEMAS = {
  games: gameSchema,
  accounts: accountSchema,
  servers: serverSchema,
  categories: categorySchema,
  assets: assetSchema,
  services: serviceSchema,
  customers: customerSchema,
  communities: communitySchema,
  serviceCategories: serviceCategorySchema,
};

export const COLLECTION_PATHS: Record<CollectionResource, string> = {
  games: "games",
  accounts: "accounts",
  servers: "servers",
  categories: "categories",
  assets: "assets",
  services: "services",
  customers: "customers",
  communities: "communities",
  serviceCategories: "service-categories",
};

const STALE_TIME_MS = 60_000;

export type CollectionResource = keyof typeof COLLECTION_SCHEMAS;

export type CollectionItem<R extends CollectionResource> = z.infer<(typeof COLLECTION_SCHEMAS)[R]>;

export const useGames = (): UseQueryResult<Game[]> => useCollection("games");
export const useAccounts = (): UseQueryResult<Account[]> => useCollection("accounts");
export const useServers = (): UseQueryResult<Server[]> => useCollection("servers");
export const useCategories = (): UseQueryResult<Category[]> => useCollection("categories");
export const useAssets = (): UseQueryResult<Asset[]> => useCollection("assets");
export const useServices = (): UseQueryResult<Service[]> => useCollection("services");
export const useServiceCategories = (): UseQueryResult<ServiceCategory[]> => useCollection("serviceCategories");
export const useCustomers = (): UseQueryResult<Customer[]> => useCollection("customers");
export const useCommunities = (): UseQueryResult<Community[]> => useCollection("communities");

export function usePrefetchGameCatalog() {
  const queryClient = useQueryClient();

  useEffect(() => {
    for (const resource of ["accounts", "servers", "categories", "assets"] as const) {
      void queryClient.prefetchQuery(collectionOptions(resource));
    }
  }, [queryClient]);
}

function useCollection<R extends CollectionResource>(resource: R): UseQueryResult<CollectionItem<R>[]> {
  return useQuery(collectionOptions(resource));
}

function collectionOptions<R extends CollectionResource>(resource: R) {
  return queryOptions({
    queryKey: [resource],
    queryFn: async () =>
      COLLECTION_SCHEMAS[resource]
        .array()
        .parse(await apiFetch<unknown>(`/api/${COLLECTION_PATHS[resource]}`)) as CollectionItem<R>[],
    staleTime: STALE_TIME_MS,
  });
}
