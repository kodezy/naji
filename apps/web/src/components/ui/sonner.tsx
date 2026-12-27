import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import type * as React from "react";
import { useTranslation } from "react-i18next";
import { Toaster as Sonner, type ToasterProps } from "sonner";

import { useResolvedTheme } from "@/shared/theme/store";

function Toaster({ ...props }: ToasterProps) {
  const { t } = useTranslation("common");
  const theme = useResolvedTheme();

  return (
    <div className="contents" onPointerDown={(event) => event.stopPropagation()}>
      <Sonner
        theme={theme}
        containerAriaLabel={t("notifications")}
        className="toaster group"
        richColors
        icons={{
          success: <CircleCheckIcon className="size-4" />,
          info: <InfoIcon className="size-4" />,
          warning: <TriangleAlertIcon className="size-4" />,
          error: <OctagonXIcon className="size-4" />,
          loading: <Loader2Icon className="size-4 animate-spin" />,
        }}
        style={
          {
            pointerEvents: "auto",
            "--normal-bg": "var(--popover)",
            "--normal-text": "var(--popover-foreground)",
            "--normal-border": "var(--border)",
            "--success-bg": "var(--popover)",
            "--success-text": "var(--popover-foreground)",
            "--success-border": "var(--border)",
            "--info-bg": "var(--popover)",
            "--info-text": "var(--popover-foreground)",
            "--info-border": "var(--border)",
            "--warning-bg": "var(--popover)",
            "--warning-text": "var(--popover-foreground)",
            "--warning-border": "var(--border)",
            "--error-bg": "var(--popover)",
            "--error-text": "var(--destructive)",
            "--error-border": "var(--destructive)",
            "--border-radius": "var(--radius)",
          } as React.CSSProperties
        }
        {...props}
      />
    </div>
  );
}

export { Toaster };
