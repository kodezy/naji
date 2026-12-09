import { Globe } from "lucide-react";

import { CatalogList } from "@/components/catalog/catalog-list";
import { useWorlds } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";

type WorldsTabProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function WorldsTab({ gameId, creating, onCreatingChange }: WorldsTabProps) {
  const query = useWorlds();
  const worlds = (query.data ?? []).filter((world) => world.gameId === gameId);
  const create = useCreateCatalogItem("worlds");
  const update = useUpdateCatalogItem("worlds");
  const remove = useDeleteCatalogItem("worlds");

  return (
    <CatalogList
      noun="world"
      items={worlds}
      loading={query.isPending}
      failed={query.isError && !query.data}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
      empty={{
        icon: Globe,
        title: "No worlds yet",
        text: "A world is a server or realm where items are traded.",
      }}
      onCreate={(name) => create.mutateAsync({ gameId, name })}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
