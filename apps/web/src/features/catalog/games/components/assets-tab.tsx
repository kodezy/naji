import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CategoriesList } from "@/features/catalog/categories/components/categories-list";
import { CatalogSection } from "@/features/catalog/components/catalog-section";
import { AssetsList } from "@/features/catalog/games/components/assets-list";
import { useAssets, useCategories } from "@/shared/api/use-collections";

type Section = "assets" | "categories";

export function AssetsTab({ gameId }: { gameId: string }) {
  const { t } = useTranslation("catalog");
  const [creating, setCreating] = useState<Section>();
  const hasAssets = (useAssets().data ?? []).some((asset) => asset.gameId === gameId);
  const hasCategories = (useCategories().data ?? []).some((category) => category.gameId === gameId);

  return (
    <div className="flex flex-col gap-6">
      <CatalogSection
        title={t("categories")}
        newLabel={t("kinds.category.new")}
        canCreate={hasCategories}
        onNew={() => setCreating("categories")}
      >
        <CategoriesList
          gameId={gameId}
          creating={creating === "categories"}
          onCreatingChange={(open) => setCreating(open ? "categories" : undefined)}
        />
      </CatalogSection>
      <CatalogSection
        title={t("assets")}
        newLabel={t("kinds.asset.new")}
        canCreate={hasAssets}
        onNew={() => setCreating("assets")}
      >
        <AssetsList
          gameId={gameId}
          creating={creating === "assets"}
          onCreatingChange={(open) => setCreating(open ? "assets" : undefined)}
        />
      </CatalogSection>
    </div>
  );
}
