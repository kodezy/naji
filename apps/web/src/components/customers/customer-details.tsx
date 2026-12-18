import type { CustomerSummary } from "@naji/schemas";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import { SignedAmount } from "@/components/values/signed-amount";
import { useFormat } from "@/shared/i18n/use-format";

export function CustomerDetails({ customer }: { customer: CustomerSummary }) {
  const { t } = useTranslation("customers");
  const { dateTime } = useFormat();

  return (
    <div className="flex px-4 py-3 max-md:sticky max-md:left-0 max-md:w-[calc(100vw-2.125rem)] md:pr-6 md:pl-21">
      <dl className="grid w-max max-w-full grid-cols-[max-content_minmax(0,24rem)] items-baseline gap-x-4 gap-y-1.5 text-sm">
        <Detail label={t("bought")}>
          <Money value={customer.totalBought} />
        </Detail>
        <Detail label={t("sold")}>
          <Money value={customer.totalSold} />
        </Detail>
        <Detail label={t("transactions")}>
          <Quantity value={customer.transactions} />
        </Detail>
        <Detail label={t("realizedProfit")}>
          <SignedAmount value={customer.realizedProfit} />
        </Detail>
        <Detail label={t("lastTransaction")}>
          {customer.lastTransactionOn ? (
            <span className="tabular">{dateTime(customer.lastTransactionOn)}</span>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </Detail>
      </dl>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="whitespace-nowrap text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words">{children}</dd>
    </>
  );
}
