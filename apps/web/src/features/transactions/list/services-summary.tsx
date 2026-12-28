import { CircleCheck, CircleSlash, Hourglass } from "lucide-react";
import { useTranslation } from "react-i18next";

import { StatCard, StatRow } from "@/components/ui/stat-card";
import { useFilters } from "@/hooks/use-filters";
import { useServicesOverview } from "@/hooks/use-performance";

export function ServicesSummary() {
  const { t } = useTranslation("transactions");
  const { search } = useFilters();
  const { data } = useServicesOverview(search);

  return (
    <StatRow>
      <StatCard label={t("summaryInProgress")} icon={Hourglass} value={data?.inProgress} />
      <StatCard label={t("summaryCompleted")} icon={CircleCheck} value={data?.completed} />
      <StatCard label={t("summaryCanceled")} icon={CircleSlash} value={data?.canceled} />
    </StatRow>
  );
}
