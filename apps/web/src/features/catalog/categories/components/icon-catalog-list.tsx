import type { CategoryIcon as CategoryIconKey } from "@naji/schemas";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  type CategoryUsage,
  DeleteCategoryDialog,
} from "@/features/catalog/categories/components/delete-category-dialog";
import { IconPicker } from "@/features/catalog/categories/components/icon-picker";
import { CatalogList } from "@/features/catalog/components/catalog-list";
import { describeApiError } from "@/shared/api/describe-error";
import {
  type CategoryResource,
  useCreateCollectionItem,
  useDeleteCategory,
  useUpdateCollectionItem,
} from "@/shared/api/use-collection-mutations";
import { notifyError } from "@/shared/feedback/notify";

type IconCatalogListProps = {
  noun: "category" | "serviceCategory";
  resource: CategoryResource;
  gameId: string;
  items: { id: string; name: string; icon: CategoryIconKey }[];
  usage: CategoryUsage;
  loading: boolean;
  failed: boolean;
  emptyIcon: LucideIcon;
  creating: boolean;
  onCreatingChange: (open: boolean) => void;
  onRetry: () => void;
};

export function IconCatalogList({ noun, resource, gameId, items, usage, emptyIcon, ...rest }: IconCatalogListProps) {
  const { t } = useTranslation("catalog");
  const create = useCreateCollectionItem(resource);
  const update = useUpdateCollectionItem(resource);
  const remove = useDeleteCategory(resource);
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
      renderDeleteDialog={({ item, ...dialog }) => (
        <DeleteCategoryDialog
          noun={noun}
          category={item}
          destinations={items.filter(({ id }) => id !== item.id)}
          usage={usage}
          {...dialog}
        />
      )}
      onCreate={createItem}
      onRename={(id, name) => update.mutateAsync({ id, body: { name } })}
      onDelete={(id, moveTo) => remove.mutateAsync({ id, moveTo })}
    />
  );
}
