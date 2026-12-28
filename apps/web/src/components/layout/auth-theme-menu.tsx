import { SunMoon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { ThemeOptions } from "@/components/layout/theme-options";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function AuthThemeMenu() {
  const { t } = useTranslation("auth");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("theme")}>
          <SunMoon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={8} className="min-w-40">
        <ThemeOptions />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
