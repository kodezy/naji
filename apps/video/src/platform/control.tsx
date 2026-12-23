import type { LucideIcon } from "lucide-react";

type ControlProps = {
  label: string;
  icon: LucideIcon;
};

export function Control({ label, icon: Icon }: ControlProps) {
  return (
    <span
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        height: 52,
        padding: "0 18px",
        border: "2px solid var(--input)",
        borderRadius: 10,
        whiteSpace: "nowrap",
      }}
    >
      <Icon size={24} color="var(--muted-foreground)" />
      {label}
    </span>
  );
}
