import { HandCoins } from "lucide-react";

import { IconCatalogList } from "@/features/catalog/categories/components/icon-catalog-list";
import { useServiceCategories } from "@/shared/api/use-collections";

type ServiceCategoriesListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function ServiceCategoriesList({ gameId, creating, onCreatingChange }: ServiceCategoriesListProps) {
  const query = useServiceCategories();

  return (
    <IconCatalogList
      noun="serviceCategory"
      resource="serviceCategories"
      gameId={gameId}
      items={(query.data ?? []).filter((category) => category.gameId === gameId)}
      loading={query.isPending}
      failed={query.isError && !query.data}
      emptyIcon={HandCoins}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
    />
  );
}
