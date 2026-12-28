import { useRouter } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { EmptyFrame } from "@/components/ui/empty-frame";

export function LoadErrorPage() {
  const { t } = useTranslation("common");
  const router = useRouter();

  return (
    <div role="alert" className="h-svh">
      <EmptyFrame
        icon={<TriangleAlert />}
        title={t("loadError.title")}
        description={t("loadError.description")}
        action={
          <Button variant="outline" onClick={() => void router.invalidate()}>
            {t("loadError.action")}
          </Button>
        }
      />
    </div>
  );
}
