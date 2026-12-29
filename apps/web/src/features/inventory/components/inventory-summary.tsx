import type { InventoryAsset } from "@naji/schemas";
import { Boxes, Hourglass } from "lucide-react";
import { useTranslation } from "react-i18next";

import { StatCard, StatRow } from "@/components/ui/stat-card";
import { Money } from "@/components/values/money";
import { fromCostUnits, toCostUnits } from "@/features/inventory/utils/cost-units";

export function InventorySummary({ assets }: { assets: InventoryAsset[] | undefined }) {
  const { t } = useTranslation("inventory");

  return (
    <StatRow>
      <StatCard label={t("summaryCost")} icon={Boxes} value={assets && <Money value={totalCost(assets)} />} />
      <StatCard
        label={t("summaryHold")}
        icon={Hourglass}
        value={assets && (assets.length === 0 ? "—" : t("days", { count: averageIdleDays(assets) }))}
      />
    </StatRow>
  );
}

function totalCost(assets: InventoryAsset[]): string {
  return fromCostUnits(assets.reduce((total, { cost }) => total + toCostUnits(cost), 0n));
}

function averageIdleDays(assets: InventoryAsset[]): number {
  return Math.round(assets.reduce((total, { idleDays }) => total + idleDays, 0) / assets.length);
}
