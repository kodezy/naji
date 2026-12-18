import { Gem } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CatalogList } from "@/components/catalog/catalog-list";
import { CategoryIcon } from "@/components/categories/category-icon";
import { CategoryPicker } from "@/components/categories/category-picker";
import { CategorySelect } from "@/components/categories/category-select";
import { useAssets, useCategories } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";

type AssetsListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function AssetsList({ gameId, creating, onCreatingChange }: AssetsListProps) {
  const { t } = useTranslation("catalog");
  const query = useAssets();
  const assets = (query.data ?? []).filter((asset) => asset.gameId === gameId);
  const categories = (useCategories().data ?? []).filter((category) => category.gameId === gameId);
  const create = useCreateCatalogItem("assets");
  const update = useUpdateCatalogItem("assets");
  const remove = useDeleteCatalogItem("assets");
  const [chosen, setChosen] = useState("");
  const categoryId = chosen || categories[0]?.id || "";

  return (
    <CatalogList
      noun="asset"
      items={assets}
      loading={query.isPending}
      failed={query.isError && !query.data}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
      emptyIcon={Gem}
      createExtra={
        <CategorySelect
          categories={categories}
          value={categoryId}
          label={t("categoryForNewAsset")}
          onChange={setChosen}
        />
      }
      renderPrefix={(asset) => {
        const category = categories.find(({ id }) => id === asset.categoryId);

        return category && <CategoryIcon icon={category.icon} />;
      }}
      renderMeta={(asset) => (
        <CategoryPicker
          itemId={asset.id}
          itemName={asset.name}
          categoryId={asset.categoryId}
          categories={categories}
          onChange={(id) => update.mutate({ id: asset.id, body: { categoryId: id } })}
        />
      )}
      onCreate={(name) => create.mutateAsync({ gameId, name, categoryId })}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
