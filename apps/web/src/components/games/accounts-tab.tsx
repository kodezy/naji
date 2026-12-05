import { NamedList } from "@/components/catalog/named-list";
import { useAccounts } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";

export function AccountsTab({ gameId }: { gameId: string }) {
  const accounts = (useAccounts().data ?? []).filter((account) => account.gameId === gameId);
  const create = useCreateCatalogItem("accounts");
  const update = useUpdateCatalogItem("accounts");
  const remove = useDeleteCatalogItem("accounts");

  return (
    <NamedList
      noun="account"
      items={accounts}
      emptyText="No accounts yet. An account is where your stock lives, like a character or a bank."
      onCreate={(name) => create.mutateAsync({ gameId, name })}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
