import { cn } from "@/shared/cn";
import { formatPercent } from "@/shared/format/percent";

const TONES = { profit: "text-profit", loss: "text-loss", neutral: "text-muted-foreground" } as const;

export function Percent({ value }: { value: string | null }) {
  if (value === null) {
    return <span className="tabular text-muted-foreground">—</span>;
  }

  const { text, tone } = formatPercent(value);

  return <span className={cn("tabular", TONES[tone])}>{text}</span>;
}
