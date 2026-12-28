import { Link } from "@tanstack/react-router";
import { SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { EmptyFrame } from "@/components/ui/empty-frame";

export function NotFoundPage() {
  const { t } = useTranslation("common");

  return (
    <div className="h-svh">
      <EmptyFrame
        icon={<SearchX />}
        title={t("notFound.title")}
        description={t("notFound.description")}
        action={
          <Button asChild variant="outline">
            <Link to="/">{t("notFound.action")}</Link>
          </Button>
        }
      />
    </div>
  );
}
