import { NamedList } from "@/components/catalog/named-list";
import { useWorlds } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";

export function WorldsTab({ gameId }: { gameId: string }) {
  const worlds = (useWorlds().data ?? []).filter((world) => world.gameId === gameId);
  const create = useCreateCatalogItem("worlds");
  const update = useUpdateCatalogItem("worlds");
  const remove = useDeleteCatalogItem("worlds");

  return (
    <NamedList
      noun="world"
      items={worlds}
      emptyText="No worlds yet. A world is a server or realm where items are traded."
      onCreate={(name) => create.mutateAsync({ gameId, name })}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
