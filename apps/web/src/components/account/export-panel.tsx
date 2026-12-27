import type { ExportDto } from "@naji/schemas";
import { Download, Loader2, TriangleAlert } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { EmptyFrame } from "@/components/ui/empty-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { EXPORT_FILE_URL, useExport, useRequestExport } from "@/hooks/use-export";
import { describeApiError } from "@/shared/api/describe-error";
import { notifyError } from "@/shared/feedback/notify";
import { toIsoDate } from "@/shared/format/date";
import { useFormat } from "@/shared/i18n/use-format";

export function ExportPanel() {
  const { t } = useTranslation("account");
  const { data, isPending, isError, refetch } = useExport();
  const request = useRequestExport();
  const statusRef = useRef<HTMLDivElement>(null);

  function requestExport() {
    request.mutate(undefined, {
      onSuccess: () => statusRef.current?.focus(),
      onError: (error) => notifyError(t("dataNotRequested", { reason: describeApiError(error) })),
    });
  }

  if (isError && data === undefined) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <EmptyFrame
          dashed
          icon={<TriangleAlert />}
          title={t("dataLoadFailed")}
          description={t("loadFailedHint")}
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              {t("retry")}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4">
      <p className="text-sm text-muted-foreground">{t("dataIntro")}</p>
      {isPending && <Skeleton className="mt-4 h-8 w-32" />}
      <div ref={statusRef} role="status" tabIndex={-1} className="outline-none">
        {data && <ExportStatus current={data} />}
      </div>
      {data !== undefined && data?.status !== "PENDING" && (
        <div className="mt-4 flex flex-wrap gap-2">
          {data?.status === "READY" && (
            <Button asChild>
              <a href={EXPORT_FILE_URL} download>
                <Download />
                {t("downloadData")}
              </a>
            </Button>
          )}
          <Button
            type="button"
            variant={data?.status === "READY" ? "outline" : "default"}
            disabled={request.isPending}
            onClick={requestExport}
          >
            {request.isPending && <Loader2 className="animate-spin" />}
            {t(requestLabel(data))}
          </Button>
        </div>
      )}
    </div>
  );
}

function ExportStatus({ current }: { current: ExportDto }) {
  const { t } = useTranslation("account");
  const format = useFormat();

  if (current.status === "PENDING") {
    return (
      <p className="mt-4 flex items-start gap-3 rounded-lg border px-3 py-3 text-sm">
        <Loader2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 animate-spin text-muted-foreground" />
        {t("dataPreparing")}
      </p>
    );
  }

  if (current.status === "FAILED") {
    return (
      <p className="mt-4 flex items-start gap-3 rounded-lg border px-3 py-3 text-sm">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
        {t("dataFailed")}
      </p>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-0.5 rounded-lg border px-3 py-3">
      <p className="text-sm font-medium">{t("dataReadyToDownload")}</p>
      <p className="flex flex-wrap gap-x-1 text-xs text-muted-foreground">
        {current.byteSize !== null && (
          <>
            <span>{format.fileSize(current.byteSize)}</span>
            <span aria-hidden="true">·</span>
          </>
        )}
        {current.expiresAt && (
          <span>{t("dataAvailableUntil", { date: format.date(toIsoDate(new Date(current.expiresAt))) })}</span>
        )}
      </p>
      {current.missingAttachments > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">
          {t("dataMissingAttachments", { count: current.missingAttachments })}
        </p>
      )}
    </div>
  );
}

function requestLabel(current: ExportDto | null) {
  switch (current?.status) {
    case "READY":
      return "generateDataAgain";
    case "FAILED":
      return "retry";
    default:
      return "exportData";
  }
}
