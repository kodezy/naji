import { UserRound } from "lucide-react";

import { CatalogList } from "@/features/catalog/components/catalog-list";
import {
  useCreateCollectionItem,
  useDeleteCollectionItem,
  useUpdateCollectionItem,
} from "@/shared/api/use-collection-mutations";
import { useAccounts } from "@/shared/api/use-collections";

type AccountsTabProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function AccountsTab({ gameId, creating, onCreatingChange }: AccountsTabProps) {
  const query = useAccounts();
  const accounts = (query.data ?? []).filter((account) => account.gameId === gameId);
  const create = useCreateCollectionItem("accounts");
  const update = useUpdateCollectionItem("accounts");
  const remove = useDeleteCollectionItem("accounts");

  return (
    <CatalogList
      noun="account"
      items={accounts}
      loading={query.isPending}
      failed={query.isError && !query.data}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
      emptyIcon={UserRound}
      onCreate={(name) => create.mutateAsync({ gameId, name })}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
