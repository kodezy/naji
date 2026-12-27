import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { EXPORT_FILE_URL, useExport } from "@/hooks/use-export";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

export function ExportNotice() {
  const { t } = useTranslation("account");
  const { data } = useExport();
  const pendingId = useRef<string>(undefined);

  useEffect(() => {
    if (!data) {
      return;
    }

    if (data.status === "PENDING") {
      pendingId.current = data.id;

      return;
    }

    if (pendingId.current !== data.id) {
      return;
    }

    pendingId.current = undefined;

    if (data.status === "FAILED") {
      notifyError(t("dataFailed"));

      return;
    }

    notifySuccess(t("dataReady"), {
      action: (
        <Button asChild size="sm" variant="outline" className="ml-auto">
          <a href={EXPORT_FILE_URL} download>
            {t("downloadData")}
          </a>
        </Button>
      ),
    });
  }, [data, t]);

  return null;
}
