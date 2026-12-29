import { HandCoins } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CategoryIcon } from "@/components/values/category-icon";
import { CategoryPicker } from "@/features/catalog/categories/components/category-picker";
import { NewEntryCategorySelect } from "@/features/catalog/categories/components/new-entry-category-select";
import { CatalogList } from "@/features/catalog/components/catalog-list";
import { useReferenceGameId } from "@/features/catalog/reference/api/use-reference";
import { type ReferencePick, toReferenceInput } from "@/features/catalog/reference/utils/reference-pick";
import {
  useCreateCollectionItem,
  useDeleteCollectionItem,
  useUpdateCollectionItem,
} from "@/shared/api/use-collection-mutations";
import { useServiceCategories, useServices } from "@/shared/api/use-collections";

type ServicesListProps = { gameId: string; creating: boolean; onCreatingChange: (open: boolean) => void };

export function ServicesList({ gameId, creating, onCreatingChange }: ServicesListProps) {
  const { t } = useTranslation("catalog");
  const query = useServices();
  const services = (query.data ?? []).filter((service) => service.gameId === gameId);
  const categories = (useServiceCategories().data ?? []).filter((category) => category.gameId === gameId);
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
        ? { gameId, ...toReferenceInput(picked), serviceCategoryId: chosen || undefined }
        : { gameId, name, serviceCategoryId: typedCategoryId },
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
        const category = categories.find(({ id }) => id === service.serviceCategoryId);

        return category && <CategoryIcon icon={category.icon} />;
      }}
      renderMeta={(service) => (
        <CategoryPicker
          itemId={service.id}
          itemName={service.name}
          categoryId={service.serviceCategoryId}
          categories={categories}
          onChange={(id) => update.mutate({ id: service.id, body: { serviceCategoryId: id } })}
        />
      )}
      onCreate={createNamed}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
