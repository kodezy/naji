import { HandCoins } from "lucide-react";

import { IconCatalogList } from "@/features/catalog/categories/icon-catalog-list";
import { useServiceTypes } from "@/hooks/use-collections";

type ServiceCategoriesListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function ServiceCategoriesList({ gameId, creating, onCreatingChange }: ServiceCategoriesListProps) {
  const query = useServiceTypes();

  return (
    <IconCatalogList
      noun="serviceCategory"
      resource="serviceTypes"
      gameId={gameId}
      items={(query.data ?? []).filter((type) => type.gameId === gameId)}
      loading={query.isPending}
      failed={query.isError && !query.data}
      emptyIcon={HandCoins}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
    />
  );
}
