import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { CategoriesList } from "@/components/categories/categories-list";
import { ServiceCategoriesList } from "@/components/categories/service-categories-list";
import { Button } from "@/components/ui/button";
import { useCategories, useServiceTypes } from "@/hooks/use-catalog";

type Section = "assets" | "services";

export function CategoriesTab({ gameId }: { gameId: string }) {
  const { t } = useTranslation("catalog");
  const assetsId = useId();
  const servicesId = useId();
  const [creating, setCreating] = useState<Section>();
  const hasAssetCategories = (useCategories().data ?? []).some((category) => category.gameId === gameId);
  const hasServiceCategories = (useServiceTypes().data ?? []).some((type) => type.gameId === gameId);

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby={assetsId} className="flex flex-col gap-2">
        <SectionHeading
          id={assetsId}
          title={t("assetCategories")}
          action={hasAssetCategories}
          onNew={() => setCreating("assets")}
        />
        <CategoriesList
          gameId={gameId}
          creating={creating === "assets"}
          onCreatingChange={(open) => setCreating(open ? "assets" : undefined)}
        />
      </section>
      <section aria-labelledby={servicesId} className="flex flex-col gap-2">
        <SectionHeading
          id={servicesId}
          title={t("serviceCategories")}
          action={hasServiceCategories}
          onNew={() => setCreating("services")}
        />
        <ServiceCategoriesList
          gameId={gameId}
          creating={creating === "services"}
          onCreatingChange={(open) => setCreating(open ? "services" : undefined)}
        />
      </section>
    </div>
  );
}

function SectionHeading({
  id,
  title,
  action,
  onNew,
}: {
  id: string;
  title: string;
  action: boolean;
  onNew: () => void;
}) {
  const { t } = useTranslation("catalog");

  return (
    <div className="flex min-h-9 items-center justify-between gap-2">
      <h2 id={id} className="text-sm font-medium">
        {title}
      </h2>
      {action && (
        <Button type="button" variant="outline" size="sm" onClick={onNew}>
          <Plus />
          {t("kinds.category.new")}
        </Button>
      )}
    </div>
  );
}
