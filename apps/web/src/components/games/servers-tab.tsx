import { Globe } from "lucide-react";
import { useState } from "react";

import { CatalogList } from "@/components/catalog/catalog-list";
import { useServers } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";
import { useReferenceGameId } from "@/hooks/use-reference";
import { type ReferencePick, toReferenceInput } from "@/shared/reference/reference-pick";

type ServersTabProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function ServersTab({ gameId, creating, onCreatingChange }: ServersTabProps) {
  const query = useServers();
  const servers = (query.data ?? []).filter((server) => server.gameId === gameId);
  const create = useCreateCatalogItem("servers");
  const update = useUpdateCatalogItem("servers");
  const remove = useDeleteCatalogItem("servers");
  const [picked, setPicked] = useState<ReferencePick | null>(null);
  const referenceGameId = useReferenceGameId(gameId);

  return (
    <CatalogList
      noun="server"
      items={servers}
      loading={query.isPending}
      failed={query.isError && !query.data}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
      emptyIcon={Globe}
      suggestions={{ kind: "servers", referenceGameId, picked, onPick: setPicked }}
      onCreate={(name) => create.mutateAsync(picked ? { gameId, ...toReferenceInput(picked) } : { gameId, name })}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
