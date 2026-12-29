import { Gem } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CategoryIcon } from "@/components/values/category-icon";
import { CategoryPicker } from "@/features/catalog/categories/components/category-picker";
import { NewEntryCategorySelect } from "@/features/catalog/categories/components/new-entry-category-select";
import { CatalogList } from "@/features/catalog/components/catalog-list";
import { useReferenceGameId } from "@/features/catalog/reference/api/use-reference";
import { type ReferencePick, toReferenceInput } from "@/features/catalog/reference/utils/reference-pick";
import {
  useCreateCollectionItem,
  useDeleteCollectionItem,
  useUpdateCollectionItem,
} from "@/shared/api/use-collection-mutations";
import { useAssets, useCategories } from "@/shared/api/use-collections";

type AssetsListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function AssetsList({ gameId, creating, onCreatingChange }: AssetsListProps) {
  const { t } = useTranslation("catalog");
  const query = useAssets();
  const assets = (query.data ?? []).filter((asset) => asset.gameId === gameId);
  const categories = (useCategories().data ?? []).filter((category) => category.gameId === gameId);
  const create = useCreateCollectionItem("assets");
  const update = useUpdateCollectionItem("assets");
  const remove = useDeleteCollectionItem("assets");
  const [chosen, setChosen] = useState("");
  const [picked, setPicked] = useState<ReferencePick | null>(null);
  const referenceGameId = useReferenceGameId(gameId);
  const typedCategoryId = chosen || categories[0]?.id || "";

  function pick(next: ReferencePick | null) {
    setPicked(next);

    if (next) {
      setChosen("");
    }
  }

  function createNamed(name: string) {
    return create.mutateAsync(
      picked
        ? { gameId, ...toReferenceInput(picked), categoryId: chosen || undefined }
        : { gameId, name, categoryId: typedCategoryId },
    );
  }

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
        <NewEntryCategorySelect
          label={t("categoryForNewAsset")}
          placeholder={t("category")}
          categories={categories}
          picked={picked?.category}
          value={picked ? chosen : typedCategoryId}
          withIcons
          className="w-40"
          onChange={setChosen}
        />
      }
      suggestions={{ kind: "assets", referenceGameId, picked, onPick: pick }}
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
      onCreate={createNamed}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
