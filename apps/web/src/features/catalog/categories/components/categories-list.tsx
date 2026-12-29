import { Tags } from "lucide-react";

import { IconCatalogList } from "@/features/catalog/categories/components/icon-catalog-list";
import { useCategories } from "@/shared/api/use-collections";

type CategoriesListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function CategoriesList({ gameId, creating, onCreatingChange }: CategoriesListProps) {
  const query = useCategories();

  return (
    <IconCatalogList
      noun="category"
      resource="categories"
      gameId={gameId}
      items={(query.data ?? []).filter((category) => category.gameId === gameId)}
      loading={query.isPending}
      failed={query.isError && !query.data}
      emptyIcon={Tags}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
    />
  );
}
