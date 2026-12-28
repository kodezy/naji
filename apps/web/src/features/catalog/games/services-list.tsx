import { HandCoins } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CategoryIcon } from "@/components/values/category-icon";
import { CatalogList } from "@/features/catalog/catalog-list";
import { CategoryPicker } from "@/features/catalog/categories/category-picker";
import { NewEntryCategorySelect } from "@/features/catalog/categories/new-entry-category-select";
import { type ReferencePick, toReferenceInput } from "@/features/catalog/reference-pick";
import { useReferenceGameId } from "@/features/catalog/use-reference";
import {
  useCreateCollectionItem,
  useDeleteCollectionItem,
  useUpdateCollectionItem,
} from "@/hooks/use-collection-mutations";
import { useServices, useServiceTypes } from "@/hooks/use-collections";

type ServicesListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function ServicesList({ gameId, creating, onCreatingChange }: ServicesListProps) {
  const { t } = useTranslation("catalog");
  const query = useServices();
  const services = (query.data ?? []).filter((service) => service.gameId === gameId);
  const categories = (useServiceTypes().data ?? []).filter((type) => type.gameId === gameId);
  const create = useCreateCollectionItem("services");
  const update = useUpdateCollectionItem("services");
  const remove = useDeleteCollectionItem("services");
  const [chosen, setChosen] = useState("");
  const [picked, setPicked] = useState<ReferencePick | null>(null);
  const referenceGameId = useReferenceGameId(gameId);
  const typedCategoryId = chosen || categories[0]?.id || "";

  function pick(next: ReferencePick | null) {
    setPicked(next);

    if (next) {
      setChosen("");
    }
  }

  function createNamed(name: string) {
    return create.mutateAsync(
      picked
        ? { gameId, ...toReferenceInput(picked), serviceTypeId: chosen || undefined }
        : { gameId, name, serviceTypeId: typedCategoryId },
    );
  }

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
        <NewEntryCategorySelect
          label={t("categoryForNewService")}
          placeholder={t("category")}
          categories={categories}
          picked={picked?.category}
          value={picked ? chosen : typedCategoryId}
          withIcons
          className="w-40"
          onChange={setChosen}
        />
      }
      suggestions={{ kind: "services", referenceGameId, picked, onPick: pick }}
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
      onCreate={createNamed}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
