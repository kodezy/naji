import { Globe } from "lucide-react";
import { useTranslation } from "react-i18next";

import { LocaleOptions } from "@/components/layout/locale-options";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function AuthLocaleMenu() {
  const { t } = useTranslation("auth");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="absolute top-4 right-4 z-10" aria-label={t("language")}>
          <Globe />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={8} className="min-w-40">
        <LocaleOptions />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
