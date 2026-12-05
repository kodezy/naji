import type { Asset } from "@naji/schemas";
import { useState } from "react";

import { NamedList } from "@/components/catalog/named-list";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAssets, useCategories } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";

export function AssetsTab({ gameId }: { gameId: string }) {
  const assets = (useAssets().data ?? []).filter((asset) => asset.gameId === gameId);
  const categories = useCategories().data ?? [];
  const create = useCreateCatalogItem("assets");
  const update = useUpdateCatalogItem("assets");
  const remove = useDeleteCatalogItem("assets");
  const [chosen, setChosen] = useState("");
  const categoryId = chosen || categories[0]?.id || "";

  function categorySelect(label: string, value: string, onChange: (id: string) => void) {
    return (
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="w-28 sm:w-36">
          <SelectValue placeholder="Category" />
        </SelectTrigger>
        <SelectContent>
          {categories.map((category) => (
            <SelectItem key={category.id} value={category.id}>
              {category.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  function renderMeta(asset: Asset) {
    return (
      <>
        {asset.isCurrency && (
          <Badge variant="outline" className="hidden sm:inline-flex">
            Currency
          </Badge>
        )}
        {categorySelect(`Category of ${asset.name}`, asset.categoryId, (id) =>
          update.mutate({ id: asset.id, body: { categoryId: id } }),
        )}
      </>
    );
  }

  return (
    <NamedList
      noun="asset"
      items={assets}
      emptyText="No assets yet. An asset is anything you trade: an item, a character, or the in-game currency."
      createExtra={categorySelect("Category for the new asset", categoryId, setChosen)}
      renderMeta={renderMeta}
      onCreate={(name) => create.mutateAsync({ gameId, name, categoryId })}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
