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
  type ServiceType,
  serverSchema,
  serviceSchema,
  serviceTypeSchema,
} from "@naji/schemas";
import { queryOptions, type UseQueryResult, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { z } from "zod";

import { apiFetch } from "@/shared/api/client";

export const CATALOG_SCHEMAS = {
  games: gameSchema,
  accounts: accountSchema,
  servers: serverSchema,
  categories: categorySchema,
  assets: assetSchema,
  services: serviceSchema,
  customers: customerSchema,
  communities: communitySchema,
  serviceTypes: serviceTypeSchema,
};

export const CATALOG_PATHS: Record<CatalogResource, string> = {
  games: "games",
  accounts: "accounts",
  servers: "servers",
  categories: "categories",
  assets: "assets",
  services: "services",
  customers: "customers",
  communities: "communities",
  serviceTypes: "service-types",
};

const STALE_TIME_MS = 60_000;

export type CatalogResource = keyof typeof CATALOG_SCHEMAS;

export type CatalogItem<R extends CatalogResource> = z.infer<(typeof CATALOG_SCHEMAS)[R]>;

export const useGames = (): UseQueryResult<Game[]> => useCollection("games");
export const useAccounts = (): UseQueryResult<Account[]> => useCollection("accounts");
export const useServers = (): UseQueryResult<Server[]> => useCollection("servers");
export const useCategories = (): UseQueryResult<Category[]> => useCollection("categories");
export const useAssets = (): UseQueryResult<Asset[]> => useCollection("assets");
export const useServices = (): UseQueryResult<Service[]> => useCollection("services");
export const useServiceTypes = (): UseQueryResult<ServiceType[]> => useCollection("serviceTypes");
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

function useCollection<R extends CatalogResource>(resource: R): UseQueryResult<CatalogItem<R>[]> {
  return useQuery(collectionOptions(resource));
}

function collectionOptions<R extends CatalogResource>(resource: R) {
  return queryOptions({
    queryKey: [resource],
    queryFn: async () =>
      CATALOG_SCHEMAS[resource]
        .array()
        .parse(await apiFetch<unknown>(`/api/${CATALOG_PATHS[resource]}`)) as CatalogItem<R>[],
    staleTime: STALE_TIME_MS,
  });
}
