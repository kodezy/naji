import type { LucideIcon } from "lucide-react";

type SortLabelProps = {
  text: string;
  icon: LucideIcon | undefined;
  align?: "flex-start" | "flex-end";
};

export function SortLabel({ text, icon: Icon, align = "flex-start" }: SortLabelProps) {
  return (
    <span
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: align,
        gap: 8,
        color: Icon ? "var(--foreground)" : undefined,
      }}
    >
      {text}
      {Icon && <Icon size={22} />}
    </span>
  );
}
