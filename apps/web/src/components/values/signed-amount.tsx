import { cn } from "@/shared/cn";
import { formatSigned } from "@/shared/format/money";

const TONES = { profit: "text-profit", loss: "text-loss", neutral: "text-muted-foreground" } as const;

export function SignedAmount({ value }: { value: string | null }) {
  if (value === null) {
    return <span className="tabular text-muted-foreground">—</span>;
  }

  const { text, tone } = formatSigned(value);

  return <span className={cn("tabular", TONES[tone])}>{text}</span>;
}
