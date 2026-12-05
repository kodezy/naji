import { Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { z } from "zod";

import { Quantity } from "@/components/values/quantity";
import { formatDate } from "@/shared/format/date";

const detailsSchema = z.object({
  transactionId: z.string(),
  occurredOn: z.string(),
  available: z.number(),
  requested: z.number(),
});

type InsufficientBalanceAlertProps = {
  details: unknown;
  assetName: string;
  onNavigate: () => void;
};

export function InsufficientBalanceAlert({ details, assetName, onNavigate }: InsufficientBalanceAlertProps) {
  const parsed = detailsSchema.safeParse(details);

  return (
    <div role="alert" className="flex gap-2 rounded-md border border-destructive/50 p-3 text-sm">
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
      <div className="flex flex-col gap-1">
        <p className="font-medium">This change would leave a sale without enough balance.</p>
        {parsed.success && (
          <p className="text-muted-foreground">
            Sale on {formatDate(parsed.data.occurredOn)} of {assetName} needs <Quantity value={parsed.data.requested} />
            ; only <Quantity value={parsed.data.available} /> would be available.{" "}
            <Link
              to="/transactions"
              search={{ from: parsed.data.occurredOn, to: parsed.data.occurredOn }}
              className="text-foreground underline underline-offset-2"
              onClick={onNavigate}
            >
              View sale
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
