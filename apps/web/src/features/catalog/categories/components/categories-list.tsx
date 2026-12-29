import { Tags } from "lucide-react";

import { IconCatalogList } from "@/features/catalog/categories/components/icon-catalog-list";
import { useAssets, useCategories } from "@/shared/api/use-collections";

type CategoriesListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function CategoriesList({ gameId, creating, onCreatingChange }: CategoriesListProps) {
  const query = useCategories();
  const assets = useAssets();

  return (
    <IconCatalogList
      noun="category"
      resource="categories"
      gameId={gameId}
      items={(query.data ?? []).filter((category) => category.gameId === gameId)}
      usage={{ loading: assets.isPending, categoryIds: (assets.data ?? []).map(({ categoryId }) => categoryId) }}
      loading={query.isPending}
      failed={query.isError && !query.data}
      emptyIcon={Tags}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
    />
  );
}
