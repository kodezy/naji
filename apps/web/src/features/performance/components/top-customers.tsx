import { type RankingMetric, rankingMetricSchema, type TopCommunity, type TopCustomer } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { RankingCard } from "@/features/performance/components/ranking-card";
import { SegmentedToggle } from "@/features/performance/components/segmented-toggle";
import type { FilterSearch } from "@/shared/filters/search";

export type CustomerSubject = "customers" | "communities";

type TopCustomersProps = {
  subject: CustomerSubject;
  customers: TopCustomer[] | undefined;
  communities: TopCommunity[] | undefined;
  metric: RankingMetric;
  scope: FilterSearch;
  onSubjectChange: (subject: CustomerSubject) => void;
  onMetricChange: (metric: RankingMetric) => void;
};

export function TopCustomers({
  subject,
  customers,
  communities,
  metric,
  scope,
  onSubjectChange,
  onMetricChange,
}: TopCustomersProps) {
  const { t } = useTranslation("performance");
  const rows =
    subject === "customers"
      ? customers?.map(({ customerId, name, value }) => ({
          id: customerId,
          label: name,
          value,
          search: { ...scope, customerId },
        }))
      : communities?.map(({ communityId, name, value }) => ({
          id: communityId,
          label: name,
          value,
          search: { ...scope, communityId },
        }));

  return (
    <RankingCard
      title={t("topCustomers")}
      emptyText={subject === "customers" ? t("noCustomers") : t("noCommunities")}
      rows={rows}
      actions={
        <SegmentedToggle
          label={t("rankingSubject")}
          value={subject}
          options={[
            { value: "customers", label: t("customers") },
            { value: "communities", label: t("communities") },
          ]}
          onChange={onSubjectChange}
        />
      }
      metric={metric}
      metrics={rankingMetricSchema.options}
      onMetricChange={onMetricChange}
    />
  );
}
