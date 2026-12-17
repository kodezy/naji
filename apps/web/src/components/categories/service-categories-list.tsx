import { Swords } from "lucide-react";

import { CatalogList } from "@/components/catalog/catalog-list";
import { useServiceTypes } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";

type ServiceCategoriesListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function ServiceCategoriesList({ gameId, creating, onCreatingChange }: ServiceCategoriesListProps) {
  const query = useServiceTypes();
  const serviceTypes = (query.data ?? []).filter((type) => type.gameId === gameId);
  const create = useCreateCatalogItem("serviceTypes");
  const update = useUpdateCatalogItem("serviceTypes");
  const remove = useDeleteCatalogItem("serviceTypes");

  return (
    <CatalogList
      noun="serviceCategory"
      items={serviceTypes}
      loading={query.isPending}
      failed={query.isError && !query.data}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
      emptyIcon={Swords}
      onCreate={(name) => create.mutateAsync({ gameId, name })}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
