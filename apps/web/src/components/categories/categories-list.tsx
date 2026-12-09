import type { CategoryIcon as CategoryIconKey } from "@naji/schemas";
import { Tags } from "lucide-react";
import { useState } from "react";

import { describeCatalogError } from "@/components/catalog/catalog-error";
import { CatalogList } from "@/components/catalog/catalog-list";
import { IconPicker } from "@/components/categories/icon-picker";
import { useCategories } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";
import { notifyError } from "@/shared/feedback/notify";

type CategoriesListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function CategoriesList({ gameId, creating, onCreatingChange }: CategoriesListProps) {
  const query = useCategories();
  const categories = (query.data ?? []).filter((category) => category.gameId === gameId);
  const create = useCreateCatalogItem("categories");
  const update = useUpdateCatalogItem("categories");
  const remove = useDeleteCatalogItem("categories");
  const [newIcon, setNewIcon] = useState<CategoryIconKey>("tag");

  async function createCategory(name: string) {
    await create.mutateAsync({ gameId, name, icon: newIcon });
    setNewIcon("tag");
  }

  return (
    <CatalogList
      noun="category"
      items={categories}
      loading={query.isPending}
      failed={query.isError && !query.data}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
      empty={{
        icon: Tags,
        title: "No categories yet",
        text: "Categories group this game's assets, like items, characters, or currencies.",
      }}
      createPrefix={
        <IconPicker
          value={newIcon}
          label="Icon for the new category"
          variant="ghost"
          className="size-8 md:size-7"
          onChange={setNewIcon}
        />
      }
      renderPrefix={(category) => (
        <IconPicker
          value={category.icon}
          label={`Icon for ${category.name}`}
          variant="ghost"
          onChange={(icon) =>
            update.mutate(
              { id: category.id, body: { icon } },
              { onError: (failure) => notifyError(`Icon not changed: ${describeCatalogError(failure, "category")}`) },
            )
          }
        />
      )}
      onCreate={createCategory}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
