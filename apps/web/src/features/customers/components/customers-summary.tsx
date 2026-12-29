import type { CustomerSummary } from "@naji/schemas";
import { TrendingUp, UserCheck } from "lucide-react";
import { useTranslation } from "react-i18next";

import { StatCard, StatRow } from "@/components/ui/stat-card";
import { SignedAmount } from "@/components/values/signed-amount";
import { useCustomersOverview } from "@/features/customers/api/use-customer-summaries";
import type { FilterSearch } from "@/shared/filters/search";

type CustomersSummaryProps = { search: FilterSearch; customers: CustomerSummary[] | undefined };

export function CustomersSummary({ search, customers }: CustomersSummaryProps) {
  const { t } = useTranslation("customers");
  const { data } = useCustomersOverview(search);

  return (
    <StatRow>
      <StatCard label={t("summaryActive")} icon={UserCheck} value={data?.active} />
      <StatCard
        label={t("summaryProfitPerCustomer")}
        icon={TrendingUp}
        value={
          data &&
          customers &&
          (data.active === 0 ? "—" : <SignedAmount value={profitPerCustomer(customers, data.active)} />)
        }
      />
    </StatRow>
  );
}

function profitPerCustomer(customers: CustomerSummary[], active: number): string {
  return (customers.reduce((total, { realizedProfit }) => total + Number(realizedProfit), 0) / active).toFixed(2);
}
