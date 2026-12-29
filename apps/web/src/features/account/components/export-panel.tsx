import { Download, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { useExport } from "@/features/account/api/use-export";

export function ExportPanel() {
  const { t } = useTranslation("account");
  const { preparing, exportData } = useExport();

  return (
    <div className="flex min-h-0 flex-1 flex-col items-start overflow-y-auto px-5 py-4">
      <p className="text-sm text-muted-foreground">{t("dataIntro")}</p>
      <Button type="button" className="mt-4 aria-disabled:opacity-50" aria-disabled={preparing} onClick={exportData}>
        {preparing ? <Loader2 className="animate-spin" /> : <Download />}
        {t(preparing ? "dataPreparing" : "exportData")}
      </Button>
      <p role="status" className="mt-2 text-xs text-muted-foreground">
        {preparing && t("dataPreparingHint")}
      </p>
    </div>
  );
}
