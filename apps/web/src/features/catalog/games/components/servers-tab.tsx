import { Globe } from "lucide-react";
import { useState } from "react";

import { CatalogList } from "@/features/catalog/components/catalog-list";
import { useReferenceGameId } from "@/features/catalog/reference/api/use-reference";
import { type ReferencePick, toReferenceInput } from "@/features/catalog/reference/utils/reference-pick";
import {
  useCreateCollectionItem,
  useDeleteCollectionItem,
  useUpdateCollectionItem,
} from "@/shared/api/use-collection-mutations";
import { useServers } from "@/shared/api/use-collections";

type ServersTabProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function ServersTab({ gameId, creating, onCreatingChange }: ServersTabProps) {
  const query = useServers();
  const servers = (query.data ?? []).filter((server) => server.gameId === gameId);
  const create = useCreateCollectionItem("servers");
  const update = useUpdateCollectionItem("servers");
  const remove = useDeleteCollectionItem("servers");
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
