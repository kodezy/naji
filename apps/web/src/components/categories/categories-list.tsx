import { NamedList } from "@/components/catalog/named-list";
import { useCategories } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";

export function CategoriesList() {
  const categories = useCategories().data ?? [];
  const create = useCreateCatalogItem("categories");
  const update = useUpdateCatalogItem("categories");
  const remove = useDeleteCatalogItem("categories");

  return (
    <NamedList
      noun="category"
      items={categories}
      emptyText="No categories yet. Categories group assets and are shared by all games."
      onCreate={(name) => create.mutateAsync({ name })}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
