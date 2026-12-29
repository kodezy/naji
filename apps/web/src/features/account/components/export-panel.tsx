import { Download, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { useExport } from "@/features/account/api/use-export";
import { AttachmentUsage } from "@/features/account/components/attachment-usage";
import { DeleteAccount } from "@/features/account/components/delete-account";

export function ExportPanel({ email }: { email: string }) {
  const { t } = useTranslation("account");
  const { preparing, exportData } = useExport();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">
      <AttachmentUsage />
      <section className="flex flex-col items-start">
        <h3 className="text-sm font-medium">{t("exportData")}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{t("exportDataHint")}</p>
        <Button
          type="button"
          variant="outline"
          className="mt-4 aria-disabled:opacity-50"
          aria-disabled={preparing}
          onClick={exportData}
        >
          {preparing ? <Loader2 className="animate-spin" /> : <Download />}
          {t(preparing ? "dataPreparing" : "export")}
        </Button>
        <p role="status" className="mt-2 text-xs text-muted-foreground">
          {preparing && t("dataPreparingHint")}
        </p>
      </section>
      <DeleteAccount email={email} />
    </div>
  );
}
