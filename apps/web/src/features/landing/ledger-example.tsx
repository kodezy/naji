import type { TransactionType } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import { TypeBadge } from "@/components/values/type-badge";

type Step = {
  type: TransactionType;
  quantity: number;
  total: string;
  stock: number;
  averageCost: string;
  profit: string | null;
};

const STEPS: Step[] = [
  { type: "BUY", quantity: 2, total: "200.00", stock: 2, averageCost: "100.00", profit: null },
  { type: "BUY", quantity: 1, total: "160.00", stock: 3, averageCost: "120.00", profit: null },
  { type: "SELL", quantity: 1, total: "180.00", stock: 2, averageCost: "120.00", profit: "60.00" },
];

export function LedgerExample() {
  const { t } = useTranslation("landing");

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table className="max-sm:[&_td]:px-1.5 max-sm:[&_td]:py-2 max-sm:[&_th]:px-1.5">
        <TableHeader>
          <TableRow>
            <TableHead>{t("ledger.operation")}</TableHead>
            <TableHead className="text-right max-sm:hidden">{t("ledger.total")}</TableHead>
            <TableHead className="text-right max-[359px]:hidden">{t("ledger.stock")}</TableHead>
            <TableHead className="text-right">{t("ledger.averageCost")}</TableHead>
            <TableHead className="text-right">{t("ledger.profit")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {STEPS.map((step) => (
            <TableRow key={`${step.type}-${step.total}`}>
              <TableCell>
                <span className="flex items-center gap-2">
                  <TypeBadge type={step.type} />
                  <span className="tabular">×{step.quantity}</span>
                </span>
                <span className="mt-1 block text-muted-foreground sm:hidden">
                  <Money value={step.total} />
                </span>
              </TableCell>
              <TableCell className="text-right max-sm:hidden">
                <Money value={step.total} />
              </TableCell>
              <TableCell className="tabular text-right max-[359px]:hidden">{step.stock}</TableCell>
              <TableCell className="text-right">
                <Money value={step.averageCost} />
              </TableCell>
              <TableCell className="text-right">
                <SignedAmount value={step.profit} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
