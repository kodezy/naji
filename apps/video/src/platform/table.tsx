import type { CSSProperties, ReactNode } from "react";

export const ROW_HEIGHT = 64;

export function Table({ rows, children }: { rows?: number; children: ReactNode }) {
  return (
    <div
      style={{
        minHeight: 0,
        maxHeight: rows && rows * ROW_HEIGHT,
        overflow: "hidden",
        border: "2px solid var(--border)",
        borderRadius: 14,
      }}
    >
      <div style={{ marginBottom: -2 }}>{children}</div>
    </div>
  );
}

type RowProps = {
  columns: string;
  children: ReactNode;
  highlight?: number;
  style?: CSSProperties;
};

export function Row({ columns, children, highlight = 0, style }: RowProps) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: columns,
        alignItems: "center",
        gap: 10,
        boxSizing: "border-box",
        height: ROW_HEIGHT,
        padding: "0 20px",
        borderBottom: "2px solid var(--border)",
        fontSize: 22,
        whiteSpace: "nowrap",
        backgroundColor: `color-mix(in srgb, var(--foreground) ${highlight * 10}%, var(--background))`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

type TableHeadProps = {
  columns: string;
  labels: string[];
  numericLabels: string[];
};

export function TableHead({ columns, labels, numericLabels }: TableHeadProps) {
  return (
    <Row columns={columns} style={{ fontWeight: 500, color: "var(--muted-foreground)" }}>
      {labels.map((label) => (
        <span key={label}>{label}</span>
      ))}
      {numericLabels.map((label) => (
        <span key={label} style={{ textAlign: "right" }}>
          {label}
        </span>
      ))}
    </Row>
  );
}
