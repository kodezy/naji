import type { Asset, Category } from "@naji/schemas";
import { Gem } from "lucide-react";
import { useState } from "react";

import { CatalogList } from "@/components/catalog/catalog-list";
import { CategoryIcon } from "@/components/categories/category-icon";
import { CategorySelect } from "@/components/categories/category-select";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAssets, useCategories } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";
import { cn } from "@/shared/cn";

type AssetsTabProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function AssetsTab({ gameId, creating, onCreatingChange }: AssetsTabProps) {
  const query = useAssets();
  const assets = (query.data ?? []).filter((asset) => asset.gameId === gameId);
  const categories = (useCategories().data ?? []).filter((category) => category.gameId === gameId);
  const create = useCreateCatalogItem("assets");
  const update = useUpdateCatalogItem("assets");
  const remove = useDeleteCatalogItem("assets");
  const [chosen, setChosen] = useState("");
  const categoryId = chosen || categories[0]?.id || "";
  const categoryOf = (asset: Asset) => categories.find((category) => category.id === asset.categoryId);

  return (
    <CatalogList
      noun="asset"
      items={assets}
      loading={query.isPending}
      failed={query.isError && !query.data}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
      empty={{
        icon: Gem,
        title: "No assets yet",
        text: "An asset is anything you trade in this game: an item, a character, or a currency.",
      }}
      createExtra={
        <CategorySelect
          categories={categories}
          value={categoryId}
          label="Category for the new asset"
          onChange={setChosen}
        />
      }
      renderPrefix={(asset) => {
        const category = categoryOf(asset);

        return category && <CategoryIcon icon={category.icon} />;
      }}
      renderMeta={(asset) => (
        <AssetCategory
          asset={asset}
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

function AssetCategory({
  asset,
  categories,
  onChange,
}: {
  asset: Asset;
  categories: Category[];
  onChange: (categoryId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = categories.find((category) => category.id === asset.categoryId);

  if (!current) {
    return null;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="max-w-40 px-2 font-normal text-muted-foreground"
          aria-label={`Category for ${asset.name}`}
        >
          <span className="truncate">{current.name}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-48 p-1">
        <fieldset className="m-0 flex flex-col border-0 p-0">
          <legend className="sr-only">Category for {asset.name}</legend>
          {categories.map((category) => {
            const selected = category.id === asset.categoryId;

            return (
              <label
                key={category.id}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent has-[:focus-visible]:bg-accent",
                  selected && "bg-accent",
                )}
              >
                <input
                  type="radio"
                  name={`asset-category-${asset.id}`}
                  className="sr-only"
                  checked={selected}
                  onChange={() => {
                    setOpen(false);
                    onChange(category.id);
                  }}
                />
                <CategoryIcon icon={category.icon} />
                {category.name}
              </label>
            );
          })}
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}
