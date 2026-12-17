import type { AssetTransactionDto } from "@naji/schemas";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import { SignedAmount } from "@/components/values/signed-amount";
import { useGames } from "@/hooks/use-catalog";

export function TransactionDetails({ transaction }: { transaction: AssetTransactionDto }) {
  const { t } = useTranslation("transactions");
  const games = useGames().data ?? [];
  const [preview, setPreview] = useState<string>();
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
      {transaction.media.length > 0 && (
        <ul aria-label={t("photos")} className="flex flex-wrap justify-center gap-2 md:flex-1">
          {transaction.media.map((photo, index) => (
            <li key={photo.id}>
              <button
                type="button"
                aria-label={t("viewAttachment", { n: index + 1 })}
                className="h-24 w-48 overflow-hidden rounded-md border outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setPreview(photo.url)}
              >
                <img src={photo.url} alt="" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={preview !== undefined} onOpenChange={(open) => !open && setPreview(undefined)}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{t("photo")}</DialogTitle>
            <DialogDescription className="sr-only">{t("photoPreview")}</DialogDescription>
          </DialogHeader>
          {preview && <img src={preview} alt="" className="max-h-[80vh] w-full rounded-md object-contain" />}
        </DialogContent>
      </Dialog>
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
