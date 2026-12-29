import type { TopService, TopServiceCategory } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { RankingCard } from "@/features/performance/components/ranking-card";
import { SegmentedToggle } from "@/features/performance/components/segmented-toggle";
import type { FilterSearch } from "@/shared/filters/search";

export type ServiceSubject = "services" | "categories";

type TopServicesProps = {
  subject: ServiceSubject;
  services: TopService[] | undefined;
  categories: TopServiceCategory[] | undefined;
  scope: FilterSearch;
  showGameContext: boolean;
  onSubjectChange: (subject: ServiceSubject) => void;
};

export function TopServices({
  subject,
  services,
  categories,
  scope,
  showGameContext,
  onSubjectChange,
}: TopServicesProps) {
  const { t } = useTranslation("performance");
  const rows =
    subject === "services"
      ? services?.map(({ serviceId, serviceCategoryId, name, category, game, value, transactions }) => ({
          id: serviceId,
          label: name,
          subtitle: [category, showGameContext ? game : undefined, t("completedCount", { count: transactions })]
            .filter(Boolean)
            .join(" · "),
          value,
          search: { ...scope, recordKind: "SERVICE" as const, serviceCategoryId, q: name },
        }))
      : categories?.map(({ name, value, serviceCategoryIds }) => ({
          id: name,
          label: name,
          value,
          search: { ...scope, recordKind: "SERVICE" as const, serviceCategoryId: serviceCategoryIds.join(",") },
        }));

  return (
    <RankingCard
      title={t("topServices")}
      emptyText={t("noServices")}
      rows={rows}
      signed
      actions={
        <SegmentedToggle
          label={t("rankingSubject")}
          value={subject}
          options={[
            { value: "services", label: t("services") },
            { value: "categories", label: t("categories") },
          ]}
          onChange={onSubjectChange}
        />
      }
    />
  );
}
