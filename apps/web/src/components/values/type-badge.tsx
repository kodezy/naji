import type { TransactionType } from "@naji/schemas";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";

export function TypeBadge({ type }: { type: TransactionType }) {
  const isBuy = type === "BUY";

  return (
    <Badge className={isBuy ? "border-profit/20 bg-profit/15 text-profit" : "border-loss/20 bg-loss/15 text-loss"}>
      {isBuy ? <ArrowDownLeft /> : <ArrowUpRight />}
      {isBuy ? "Buy" : "Sell"}
    </Badge>
  );
}
