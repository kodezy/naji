import { cn } from "@/shared/cn";
import { useFormat } from "@/shared/i18n/use-format";

const TONES = { profit: "text-profit", loss: "text-loss", neutral: "text-muted-foreground" } as const;

export function SignedAmount({ value }: { value: string | null }) {
  const { signed } = useFormat();

  if (value === null) {
    return <span className="tabular text-muted-foreground">—</span>;
  }

  const { text, tone } = signed(value);

  return <span className={cn("tabular", TONES[tone])}>{text}</span>;
}
