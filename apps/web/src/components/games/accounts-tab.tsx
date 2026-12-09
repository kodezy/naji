import { UserRound } from "lucide-react";

import { CatalogList } from "@/components/catalog/catalog-list";
import { useAccounts } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";

type AccountsTabProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function AccountsTab({ gameId, creating, onCreatingChange }: AccountsTabProps) {
  const query = useAccounts();
  const accounts = (query.data ?? []).filter((account) => account.gameId === gameId);
  const create = useCreateCatalogItem("accounts");
  const update = useUpdateCatalogItem("accounts");
  const remove = useDeleteCatalogItem("accounts");

  return (
    <CatalogList
      noun="account"
      items={accounts}
      loading={query.isPending}
      failed={query.isError && !query.data}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
      empty={{
        icon: UserRound,
        title: "No accounts yet",
        text: "An account is where your stock lives, like a character or a bank.",
      }}
      onCreate={(name) => create.mutateAsync({ gameId, name })}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
