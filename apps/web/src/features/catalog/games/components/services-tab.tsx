import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ServiceCategoriesList } from "@/features/catalog/categories/components/service-categories-list";
import { CatalogSection } from "@/features/catalog/components/catalog-section";
import { ServicesList } from "@/features/catalog/games/components/services-list";
import { useServiceCategories, useServices } from "@/shared/api/use-collections";

type Section = "services" | "categories";

export function ServicesTab({ gameId }: { gameId: string }) {
  const { t } = useTranslation("catalog");
  const [creating, setCreating] = useState<Section>();
  const hasServices = (useServices().data ?? []).some((service) => service.gameId === gameId);
  const hasCategories = (useServiceCategories().data ?? []).some((category) => category.gameId === gameId);

  return (
    <div className="flex flex-col gap-6">
      <CatalogSection
        title={t("categories")}
        newLabel={t("kinds.serviceCategory.new")}
        canCreate={hasCategories}
        onNew={() => setCreating("categories")}
      >
        <ServiceCategoriesList
          gameId={gameId}
          creating={creating === "categories"}
          onCreatingChange={(open) => setCreating(open ? "categories" : undefined)}
        />
      </CatalogSection>
      <CatalogSection
        title={t("services")}
        newLabel={t("kinds.service.new")}
        canCreate={hasServices}
        onNew={() => setCreating("services")}
      >
        <ServicesList
          gameId={gameId}
          creating={creating === "services"}
          onCreatingChange={(open) => setCreating(open ? "services" : undefined)}
        />
      </CatalogSection>
    </div>
  );
}
