import { CalendarDays, ChevronsUpDown, ShoppingCart, Tag, TrendingUp, Wallet } from "lucide-react";
import { useCurrentFrame } from "remotion";

import { Money, Profit } from "../../components/money";
import { useCopy } from "../../locale/locale";
import { arrival } from "../../motion/progress";
import { Control } from "../control";
import { StatCard, StatRow } from "../stat-card";
import { TradesChart } from "../trades-chart";

const UPDATE_AT = 56;
const SERVICES_TOTAL = 270;
const SALE_TOTAL = 190;
const SALE_PROFIT = 24.5;

export function Results() {
  const { filters, labels } = useCopy();
  const updated = arrival(useCurrentFrame(), UPDATE_AT, 70);
  const sales = updated * (SERVICES_TOTAL + SALE_TOTAL);
  const profit = updated * (SERVICES_TOTAL + SALE_PROFIT);

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
        <Control label={filters.allGames} icon={ChevronsUpDown} />
        <Control label={filters.quarter} icon={CalendarDays} />
      </div>
      <StatRow>
        <StatCard label={labels.purchases} icon={ShoppingCart}>
          <Money value={35583.82} />
        </StatCard>
        <StatCard label={labels.sales} icon={Tag}>
          <Money value={38918.97 + sales} />
        </StatCard>
        <StatCard label={labels.profit} icon={TrendingUp}>
          <Profit value={9957.75 + profit} />
        </StatCard>
        <StatCard label={labels.balance} icon={Wallet}>
          <Profit value={3335.15 + sales} />
        </StatCard>
      </StatRow>
      <TradesChart lastSale={1573 + sales} />
    </>
  );
}
