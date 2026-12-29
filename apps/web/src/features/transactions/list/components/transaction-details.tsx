import type { AssetTransactionDto, ServiceTransactionDto, TransactionDto } from "@naji/schemas";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { CategoryIcon } from "@/components/values/category-icon";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import { SignedAmount } from "@/components/values/signed-amount";
import { AttachmentList } from "@/features/transactions/attachments/components/attachment-list";
import { ServiceStatusLabel } from "@/features/transactions/components/service-status";
import { useGames } from "@/shared/api/use-collections";
import { useFormat } from "@/shared/i18n/use-format";

export function TransactionDetails({ transaction }: { transaction: TransactionDto }) {
  const { t } = useTranslation("transactions");
  const games = useGames().data ?? [];
  const gameName = games.find((game) => game.id === transaction.gameId)?.name;
  const sale =
    transaction.recordKind === "ASSET" && transaction.type === "SELL" && transaction.costOfSale
      ? transaction.costOfSale
      : undefined;

  return (
    <div className="flex flex-col gap-4 px-4 py-3 max-md:sticky max-md:left-0 max-md:w-[calc(100vw-2.125rem)] md:flex-row md:items-center md:gap-8 md:pr-6 md:pl-21">
      <dl className="grid w-max max-w-full grid-cols-[max-content_minmax(0,24rem)] items-baseline gap-x-4 gap-y-1.5 text-sm">
        <Detail label={t("game")}>{gameName ?? "—"}</Detail>
        <Detail label={t("account")}>{transaction.account?.name ?? "—"}</Detail>
        <Detail label={t("server")}>{transaction.server?.name ?? "—"}</Detail>
        {transaction.description && (
          <Detail label={t("note")}>
            <span className="font-normal whitespace-pre-line">{transaction.description}</span>
          </Detail>
        )}
        {transaction.recordKind === "SERVICE" ? (
          <ServiceFacts transaction={transaction} />
        ) : sale ? (
          <SaleFacts transaction={transaction} costOfSale={sale} />
        ) : (
          <PurchaseFacts transaction={transaction} />
        )}
      </dl>
      {transaction.media.length > 0 && <AttachmentList media={transaction.media} />}
    </div>
  );
}

function ServiceFacts({ transaction }: { transaction: ServiceTransactionDto }) {
  const { t } = useTranslation("transactions");
  const { dateTime, hours, money } = useFormat();
  const minutes = transaction.billableMinutes;
  const hourly = transaction.pricing === "HOURLY";

  return (
    <>
      <Detail label={t("serviceName")}>{transaction.name}</Detail>
      <Detail label={t("serviceCategory")}>
        <span className="inline-flex items-center gap-1.5">
          <CategoryIcon icon={transaction.serviceCategory.icon} className="size-3.5" />
          {transaction.serviceCategory.name}
        </span>
      </Detail>
      <Detail label={t("status")}>
        <ServiceStatusLabel status={transaction.status} />
      </Detail>
      <Detail label={t("pricing")}>
        {hourly ? t("perHour", { value: money(transaction.price) }) : <Money value={transaction.price} />}
      </Detail>
      <Detail label={t("startedAt")}>
        <span className="tabular">{dateTime(transaction.startedAt)}</span>
      </Detail>
      {transaction.completedAt && (
        <Detail label={t("completedAt")}>
          <span className="tabular">{dateTime(transaction.completedAt)}</span>
        </Detail>
      )}
      {hourly && minutes !== null && (
        <Detail label={t("billableDuration")}>
          <span className="tabular">{t("hoursValue", { value: hours(minutes) })}</span>
        </Detail>
      )}
      {transaction.status === "COMPLETED" && transaction.total !== null ? (
        <>
          <Detail label={t("total")}>
            <Money value={transaction.total} />
          </Detail>
          <Detail label={t("profit")}>
            <SignedAmount value={transaction.profit} />
          </Detail>
        </>
      ) : (
        transaction.calculatedTotal !== null && (
          <Detail label={t("estimatedTotal")}>
            <Money value={transaction.calculatedTotal} />
          </Detail>
        )
      )}
    </>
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
      <dt className="whitespace-nowrap text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words">{children}</dd>
    </>
  );
}
