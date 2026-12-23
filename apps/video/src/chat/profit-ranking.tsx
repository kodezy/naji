import { useCurrentFrame } from "remotion";

import { Profit } from "../components/money";
import { arrival } from "../motion/progress";

const RANKING = [
  { name: "Tibia Traders", profit: 1284.6 },
  { name: "Antica Market", profit: 842.15 },
  { name: "OSRS Trades", profit: 396.4 },
];
const HIGHEST = Math.max(...RANKING.map(({ profit }) => profit));

export function ProfitRanking({ start }: { start: number }) {
  const frame = useCurrentFrame();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 20, fontSize: 22, lineHeight: 1.3 }}>
      {RANKING.map(({ name, profit }, index) => (
        <div key={name}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{name}</span>
            <Profit value={profit} />
          </div>
          <div style={{ height: 8, marginTop: 6, borderRadius: 4, backgroundColor: "var(--muted)" }}>
            <div
              style={{
                width: `${arrival(frame, start + index * 5, 42) * (profit / HIGHEST) * 100}%`,
                height: 8,
                borderRadius: 4,
                backgroundColor: "var(--muted-foreground)",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
