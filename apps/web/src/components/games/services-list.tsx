import { HandCoins } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CatalogList } from "@/components/catalog/catalog-list";
import { CategoryIcon } from "@/components/categories/category-icon";
import { CategoryPicker } from "@/components/categories/category-picker";
import { CategorySelect } from "@/components/categories/category-select";
import { useServices, useServiceTypes } from "@/hooks/use-catalog";
import { useCreateCatalogItem, useDeleteCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";

type ServicesListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function ServicesList({ gameId, creating, onCreatingChange }: ServicesListProps) {
  const { t } = useTranslation("catalog");
  const query = useServices();
  const services = (query.data ?? []).filter((service) => service.gameId === gameId);
  const categories = (useServiceTypes().data ?? []).filter((type) => type.gameId === gameId);
  const create = useCreateCatalogItem("services");
  const update = useUpdateCatalogItem("services");
  const remove = useDeleteCatalogItem("services");
  const [chosen, setChosen] = useState("");
  const serviceTypeId = chosen || categories[0]?.id || "";

  return (
    <CatalogList
      noun="service"
      items={services}
      loading={query.isPending}
      failed={query.isError && !query.data}
      creating={creating}
      onCreatingChange={onCreatingChange}
      onRetry={() => query.refetch()}
      emptyIcon={HandCoins}
      createExtra={
        <CategorySelect
          categories={categories}
          value={serviceTypeId}
          label={t("categoryForNewService")}
          onChange={setChosen}
        />
      }
      renderPrefix={(service) => {
        const category = categories.find(({ id }) => id === service.serviceTypeId);

        return category && <CategoryIcon icon={category.icon} />;
      }}
      renderMeta={(service) => (
        <CategoryPicker
          itemId={service.id}
          itemName={service.name}
          categoryId={service.serviceTypeId}
          categories={categories}
          onChange={(id) => update.mutate({ id: service.id, body: { serviceTypeId: id } })}
        />
      )}
      onCreate={(name) => create.mutateAsync({ gameId, name, serviceTypeId })}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
