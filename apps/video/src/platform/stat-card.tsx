import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useIsCompact } from "../tour/stage";

type StatCardProps = {
  label: string;
  icon: LucideIcon;
  children: ReactNode;
};

export function StatRow({ children }: { children: ReactNode }) {
  const compact = useIsCompact();

  return (
    <div
      style={{
        display: "grid",
        gridAutoFlow: compact ? "row" : "column",
        gridTemplateColumns: compact ? "1fr 1fr" : undefined,
        gridAutoColumns: "1fr",
        gap: compact ? 14 : 16,
      }}
    >
      {children}
    </div>
  );
}

export function StatCard({ label, icon: Icon, children }: StatCardProps) {
  const compact = useIsCompact();

  return (
    <div
      style={{
        minWidth: 0,
        overflow: "hidden",
        padding: compact ? "14px 18px" : 18,
        border: "2px solid var(--border)",
        borderRadius: 14,
        backgroundColor: "var(--card)",
        whiteSpace: "nowrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 22, color: "var(--muted-foreground)" }}>
        <Icon size={22} />
        {label}
      </div>
      <div style={{ marginTop: 6, fontSize: compact ? 28 : 30, fontWeight: 600 }}>{children}</div>
    </div>
  );
}
