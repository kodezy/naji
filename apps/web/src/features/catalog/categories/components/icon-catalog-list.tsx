import type { CategoryIcon as CategoryIconKey } from "@naji/schemas";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { IconPicker } from "@/features/catalog/categories/components/icon-picker";
import type { CatalogNoun } from "@/features/catalog/components/catalog-create-dialog";
import { CatalogList } from "@/features/catalog/components/catalog-list";
import { describeApiError } from "@/shared/api/describe-error";
import {
  useCreateCollectionItem,
  useDeleteCollectionItem,
  useUpdateCollectionItem,
} from "@/shared/api/use-collection-mutations";
import { notifyError } from "@/shared/feedback/notify";

type IconCatalogListProps = {
  noun: CatalogNoun;
  resource: "categories" | "serviceCategories";
  gameId: string;
  items: { id: string; name: string; icon: CategoryIconKey }[];
  loading: boolean;
  failed: boolean;
  emptyIcon: LucideIcon;
  creating: boolean;
  onCreatingChange: (open: boolean) => void;
  onRetry: () => void;
};

export function IconCatalogList({ noun, resource, gameId, items, emptyIcon, ...rest }: IconCatalogListProps) {
  const { t } = useTranslation("catalog");
  const create = useCreateCollectionItem(resource);
  const update = useUpdateCollectionItem(resource);
  const remove = useDeleteCollectionItem(resource);
  const [newIcon, setNewIcon] = useState<CategoryIconKey>("tag");

  async function createItem(name: string) {
    await create.mutateAsync({ gameId, name, icon: newIcon });
    setNewIcon("tag");
  }

  return (
    <CatalogList
      noun={noun}
      items={items}
      emptyIcon={emptyIcon}
      {...rest}
      createPrefix={
        <IconPicker
          value={newIcon}
          label={t("iconForNewCategory")}
          variant="ghost"
          className="size-8 md:size-7"
          onChange={setNewIcon}
        />
      }
      renderPrefix={(item) => (
        <IconPicker
          value={item.icon}
          label={t("iconFor", { name: item.name })}
          variant="ghost"
          onChange={(icon) =>
            update.mutate(
              { id: item.id, body: { icon } },
              { onError: (failure) => notifyError(t("iconNotChanged", { reason: describeApiError(failure) })) },
            )
          }
        />
      )}
      onCreate={createItem}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id) => remove.mutateAsync(id)}
    />
  );
}
