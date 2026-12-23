import { useCopy, useMoneyFormat } from "../locale/locale";
import { useIsCompact } from "../tour/stage";

const PURCHASES = [704, 6452, 2229, 2088, 2956, 1173, 4129, 3566, 2768, 3801, 774, 3496, 1478, 211];
const SALES = [211, 3566, 4692, 1126, 3003, 3660, 1924, 3238, 704, 7672, 3449, 1853, 2416];
const TICKS = [8000, 6000, 4000, 2000, 0];
const MAX = 8000;

export function TradesChart({ lastSale }: { lastSale: number }) {
  const { labels, weeks } = useCopy();
  const compact = useIsCompact();
  const format = useMoneyFormat({ maximumFractionDigits: 0 });

  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        flexDirection: "column",
        minHeight: 0,
        padding: compact ? 18 : "24px 28px",
        border: "2px solid var(--border)",
        borderRadius: 14,
        backgroundColor: "var(--card)",
        whiteSpace: "nowrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
        {!compact && <span style={{ fontWeight: 500 }}>{labels.purchasesAndSales}</span>}
        <Legend label={labels.purchases} color="var(--chart-purchases)" />
        <Legend label={labels.sales} color="var(--chart-sales)" />
      </div>
      <div style={{ position: "relative", flex: 1, margin: compact ? "28px 8px 40px 104px" : "36px 8px 44px 120px" }}>
        {TICKS.map((tick, index) => (
          <div
            key={tick}
            style={{
              position: "absolute",
              top: `${(index / (TICKS.length - 1)) * 100}%`,
              left: 0,
              right: 0,
              borderTop: "2px solid var(--border)",
            }}
          >
            <span style={{ ...axisLabel, right: "100%", top: -14, marginRight: 18 }}>{format(tick)}</span>
          </div>
        ))}
        <svg
          aria-hidden="true"
          viewBox="0 0 1 1"
          preserveAspectRatio="none"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}
        >
          <Line values={PURCHASES} color="var(--chart-purchases)" />
          <Line values={[...SALES, lastSale]} color="var(--chart-sales)" />
        </svg>
        {weeks.map((week, index) => (
          <span
            key={week}
            style={{
              ...axisLabel,
              top: "100%",
              left: `${((index * 2) / (PURCHASES.length - 1)) * 100}%`,
              marginTop: 14,
              translate: "-50% 0",
              visibility: compact && index % 2 === 1 ? "hidden" : undefined,
            }}
          >
            {week}
          </span>
        ))}
      </div>
    </div>
  );
}

const axisLabel = { position: "absolute", fontSize: 20, color: "var(--muted-foreground)" } as const;

function Legend({ label, color }: { label: string; color: string }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 22, color: "var(--muted-foreground)" }}>
      <span style={{ width: 22, height: 4, borderRadius: 2, backgroundColor: color }} />
      {label}
    </span>
  );
}

function Line({ values, color }: { values: number[]; color: string }) {
  const points = values.map((value, index) => `${index / (values.length - 1)},${1 - value / MAX}`).join(" ");

  return (
    <polyline
      points={points}
      fill="none"
      stroke={color}
      strokeWidth={3.5}
      strokeLinejoin="round"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
  );
}
