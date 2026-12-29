import { MAX_ATTACHMENT_BYTES } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { Skeleton } from "@/components/ui/skeleton";
import { useAttachmentUsage } from "@/features/account/api/use-attachment-usage";
import { cn } from "@/shared/cn";
import { useFormat } from "@/shared/i18n/use-format";

export function AttachmentUsage() {
  const { t } = useTranslation("account");
  const { fileSize } = useFormat();
  const { data, isPending } = useAttachmentUsage();

  const freeBytes = data && data.limitBytes - data.usedBytes;
  const isLow = freeBytes !== undefined && freeBytes < MAX_ATTACHMENT_BYTES;

  return (
    <section className="flex flex-col gap-2 border-b pb-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-sm font-medium">{t("attachmentStorage")}</h3>
        {isPending ? (
          <Skeleton data-slot="attachment-usage-loading" className="h-4 w-24" />
        ) : (
          <p className="text-xs text-muted-foreground tabular-nums">
            {data
              ? t("attachmentUsage", { used: fileSize(data.usedBytes), total: fileSize(data.limitBytes) })
              : t("attachmentUsageFailed")}
          </p>
        )}
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        {data && data.usedBytes > 0 && (
          <div
            className={cn("h-full min-w-1.5 rounded-full bg-muted-foreground", isLow && "bg-destructive")}
            style={{ width: `${Math.min(data.usedBytes / data.limitBytes, 1) * 100}%` }}
          />
        )}
      </div>
      {isLow && (
        <p className="text-xs text-destructive">
          {t(freeBytes > 0 ? "attachmentStorageLow" : "attachmentStorageFull")}
        </p>
      )}
    </section>
  );
}
