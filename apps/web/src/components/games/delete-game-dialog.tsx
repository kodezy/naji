import type { Game } from "@naji/schemas";
import { useId, useState } from "react";
import { Trans, useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { useDeleteGameWithRecords, useGameDeletionImpact } from "@/hooks/use-game-deletion";
import { ApiRequestError } from "@/shared/api/client";
import { describeApiError } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { useFormat } from "@/shared/i18n/use-format";

const KINDS = [
  ["accounts", "accountCount"],
  ["servers", "serverCount"],
  ["assets", "assetCount"],
  ["services", "serviceCount"],
  ["transactions", "transactionCount"],
] as const;

type DeleteGameDialogProps = { game: Game; onClose: () => void };

export function DeleteGameDialog({ game, onClose }: DeleteGameDialogProps) {
  const { t } = useTranslation("catalog");
  const { t: common } = useTranslation("common");
  const { locale, quantity } = useFormat();
  const { id, name } = game;
  const impact = useGameDeletionImpact(id);
  const remove = useDeleteGameWithRecords();
  const nameId = useId();
  const [typedName, setTypedName] = useState("");
  const ready = impact.isSuccess && !impact.isFetching;
  const records = impact.data ? KINDS.filter(([kind]) => impact.data[kind] > 0) : [];
  const hasRecords = records.length > 0;
  const confirmed = !hasRecords || typedName.trim() === name;

  const components = { strong: <strong className="font-semibold text-foreground" /> };

  async function confirm() {
    if (!impact.data || !ready || !confirmed) {
      return;
    }

    try {
      await remove.mutateAsync({ id, confirmation: { ...impact.data, name } });
      notifySuccess(hasRecords ? t("gameDeletedWithRecords") : t("gameDeleted"));
      onClose();
    } catch (failure) {
      const changed = failure instanceof ApiRequestError && failure.code === "CONFLICT";

      notifyError(changed ? t("gameDeletionChanged") : t("gameNotDeleted", { reason: describeApiError(failure) }));

      if (changed) {
        onClose();
      }
    }
  }

  function description() {
    if (impact.isError) {
      return t("gameDeletionImpactFailed");
    }

    if (!impact.data) {
      return t("gameDeletionImpactLoading");
    }

    const list = new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(
      records.map(([kind, countKey]) =>
        t(countKey, { count: impact.data[kind], quantity: quantity(impact.data[kind]) }),
      ),
    );

    return hasRecords ? (
      <Trans t={t} i18nKey="deleteGameImpact" values={{ records: list }} components={components} />
    ) : (
      <Trans t={t} i18nKey="deleteGameDescription" components={components} />
    );
  }

  return (
    <ConfirmDialog
      open
      title={t("deleteGameTitle", { name })}
      description={description()}
      confirmLabel={hasRecords ? t("deleteGameWithRecords") : common("delete")}
      confirmDisabled={!ready || !confirmed}
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(open) => !open && onClose()}
    >
      {impact.isError && (
        <Button variant="outline" onClick={() => impact.refetch()}>
          {t("tryAgain")}
        </Button>
      )}
      {ready && hasRecords && (
        <label className="grid gap-1.5 text-sm" htmlFor={nameId}>
          <span>
            <Trans t={t} i18nKey="typeGameName" values={{ name }} components={components} />
          </span>
          <Input
            id={nameId}
            autoComplete="off"
            disabled={remove.isPending}
            value={typedName}
            onChange={(event) => setTypedName(event.target.value)}
          />
        </label>
      )}
    </ConfirmDialog>
  );
}
