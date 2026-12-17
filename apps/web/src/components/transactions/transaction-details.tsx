import type { AssetTransactionDto } from "@naji/schemas";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { AttachmentList } from "@/components/transactions/attachment-list";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import { SignedAmount } from "@/components/values/signed-amount";
import { useGames } from "@/hooks/use-catalog";

export function TransactionDetails({ transaction }: { transaction: AssetTransactionDto }) {
  const { t } = useTranslation("transactions");
  const games = useGames().data ?? [];
  const gameName = games.find((game) => game.id === transaction.gameId)?.name;
  const sale = transaction.type === "SELL" && transaction.costOfSale ? transaction.costOfSale : undefined;

  return (
    <div className="flex flex-col gap-4 px-4 py-3 max-md:sticky max-md:left-0 max-md:w-[calc(100vw-2.125rem)] md:flex-row md:items-center md:gap-8 md:pr-6 md:pl-21">
      <dl className="grid w-max max-w-full grid-cols-[6.5rem_minmax(0,24rem)] items-baseline gap-x-4 gap-y-1.5 text-sm">
        <Detail label={t("game")}>{gameName ?? "—"}</Detail>
        <Detail label={t("account")}>{transaction.account?.name ?? "—"}</Detail>
        <Detail label={t("server")}>{transaction.server?.name ?? "—"}</Detail>
        {transaction.description && (
          <Detail label={t("note")}>
            <span className="font-normal whitespace-pre-line">{transaction.description}</span>
          </Detail>
        )}
        {sale ? <SaleFacts transaction={transaction} costOfSale={sale} /> : <PurchaseFacts transaction={transaction} />}
      </dl>
      {transaction.media.length > 0 && <AttachmentList media={transaction.media} />}
    </div>
  );
}

function SaleFacts({ transaction, costOfSale }: { transaction: AssetTransactionDto; costOfSale: string }) {
  const { t } = useTranslation("transactions");

  return (
    <>
      <Detail label={t("total")}>
        <Money value={transaction.total} />
      </Detail>
      <Detail label={t("totalCost")}>
        <Money value={costOfSale} />
      </Detail>
      <Detail label={t("profit")}>
        <SignedAmount value={transaction.profit} />
      </Detail>
    </>
  );
}

function PurchaseFacts({ transaction }: { transaction: AssetTransactionDto }) {
  const { t } = useTranslation("transactions");

  return (
    <>
      <Detail label={t("unit")}>
        <Quantity value={transaction.quantity} />
      </Detail>
      <Detail label={t("unitPrice")}>
        <Money value={transaction.unitPrice} />
      </Detail>
      <Detail label={t("totalPaid")}>
        <Money value={transaction.total} />
      </Detail>
    </>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words">{children}</dd>
    </>
  );
}
