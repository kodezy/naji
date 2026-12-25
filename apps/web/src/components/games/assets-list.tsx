import type { Asset, GameAsset } from "@naji/schemas";
import { Gem, Search } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CatalogList } from "@/components/catalog/catalog-list";
import { CategoryIcon } from "@/components/categories/category-icon";
import { CategoryPicker } from "@/components/categories/category-picker";
import { NewEntryCategorySelect } from "@/components/categories/new-entry-category-select";
import { Input } from "@/components/ui/input";
import { PaginationFooter } from "@/components/ui/pagination-footer";
import { useCategories } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";
import { useGameAssets } from "@/hooks/use-game-assets";
import { describeApiError } from "@/shared/api/describe-error";
import { notifyError } from "@/shared/feedback/notify";
import { useLocale } from "@/shared/i18n/store";
import { findPickedCategory, type ReferencePick, toReferenceInput } from "@/shared/reference/reference-pick";

type AssetsListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

type AssetRow = GameAsset & { id: string };

export function AssetsList({ gameId, creating, onCreatingChange }: AssetsListProps) {
  const { t } = useTranslation("catalog");
  const locale = useLocale();
  const { rows, ownAssets, referenceGameId, loading, failed, refetch, paging } = useGameAssets(gameId);
  const items = rows.map((row) => ({ ...row, id: rowId(row) }));
  const categories = (useCategories().data ?? []).filter((category) => category.gameId === gameId);
  const create = useCreateCatalogItem("assets");
  const update = useUpdateCatalogItem("assets");
  const remove = useDeleteCatalogItem("assets");
  const [chosen, setChosen] = useState("");
  const [picked, setPicked] = useState<ReferencePick | null>(null);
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

  async function updateRow({ asset, item }: AssetRow, body: { name?: string; categoryId?: string }) {
    const saved =
      asset ??
      (item && (await create.mutateAsync({ gameId, referenceId: item.id, locale, categoryId: body.categoryId })));

    if (saved) {
      await update.mutateAsync({ id: saved.id, body });
    }
  }

  async function changeCategory(row: AssetRow, categoryId: string) {
    try {
      await updateRow(row, { categoryId });
    } catch (failure) {
      notifyError(describeApiError(failure));
    }
  }

  function categoryOf({ asset, item }: AssetRow) {
    return asset
      ? categories.find(({ id }) => id === asset.categoryId)
      : item && findPickedCategory(categories, item.category);
  }

  return (
    <CatalogList
      noun="asset"
      items={items}
      records={ownAssets.map((asset) => ({ ...asset, id: recordId(asset) }))}
      loading={loading}
      failed={failed}
      onClearSearch={paging?.search ? () => paging.changeSearch("") : undefined}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={refetch}
      emptyIcon={Gem}
      toolbar={
        paging && (
          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label={t("searchAssets")}
              placeholder={t("searchAssets")}
              className="pl-9 md:pl-8"
              value={paging.search}
              onChange={(event) => paging.changeSearch(event.target.value)}
            />
          </div>
        )
      }
      footer={
        paging && (
          <PaginationFooter
            page={paging.page}
            pageSize={paging.pageSize}
            total={paging.total}
            onPageChange={paging.changePage}
            onPageSizeChange={paging.changePageSize}
          />
        )
      }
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
      suggestions={{ kind: "items", referenceGameId, picked, onPick: pick }}
      renderPrefix={(row) => {
        const icon = categoryOf(row)?.icon ?? row.item?.category.icon;

        return icon && <CategoryIcon icon={icon} />;
      }}
      renderMeta={(row) => (
        <CategoryPicker
          itemId={row.id}
          itemName={row.name}
          categoryId={categoryOf(row)?.id}
          fallbackName={row.item?.category.name}
          categories={categories}
          onChange={(id) => changeCategory(row, id)}
        />
      )}
      canDelete={({ item }) => item === null}
      onCreate={createNamed}
      onRename={async (id, name) => {
        const row = items.find((candidate) => candidate.id === id);

        if (row) {
          await updateRow(row, { name });
        }
      }}
      onDelete={async (id) => {
        const asset = items.find((candidate) => candidate.id === id)?.asset;

        if (asset) {
          await remove.mutateAsync(asset.id);
        }
      }}
    />
  );
}

function rowId({ asset, item }: GameAsset): string {
  return asset ? recordId(asset) : (item?.id ?? "");
}

function recordId({ id, referenceId }: Asset): string {
  return referenceId ?? id;
}
