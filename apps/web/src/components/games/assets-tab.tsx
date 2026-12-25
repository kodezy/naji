import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CatalogSection } from "@/components/catalog/catalog-section";
import { CategoriesList } from "@/components/categories/categories-list";
import { AssetsList } from "@/components/games/assets-list";
import { useAssets, useCategories } from "@/hooks/use-catalog";
import { useReferenceGameId } from "@/hooks/use-reference";

type Section = "assets" | "categories";

export function AssetsTab({ gameId }: { gameId: string }) {
  const { t } = useTranslation("catalog");
  const [creating, setCreating] = useState<Section>();
  const isLinked = useReferenceGameId(gameId) !== null;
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
        canCreate={isLinked || hasAssets}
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
