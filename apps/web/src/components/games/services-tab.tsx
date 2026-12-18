import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CatalogSection } from "@/components/catalog/catalog-section";
import { ServiceCategoriesList } from "@/components/categories/service-categories-list";
import { ServicesList } from "@/components/games/services-list";
import { useServices, useServiceTypes } from "@/hooks/use-catalog";

type Section = "services" | "categories";

export function ServicesTab({ gameId }: { gameId: string }) {
  const { t } = useTranslation("catalog");
  const [creating, setCreating] = useState<Section>();
  const hasServices = (useServices().data ?? []).some((service) => service.gameId === gameId);
  const hasCategories = (useServiceTypes().data ?? []).some((type) => type.gameId === gameId);

  return (
    <div className="flex flex-col gap-6">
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
    </div>
  );
}
