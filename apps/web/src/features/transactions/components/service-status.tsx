import type { ServiceStatus } from "@naji/schemas";
import { CircleCheck, CircleDashed, CircleX, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/shared/cn";

const ICONS: Record<ServiceStatus, LucideIcon> = {
  IN_PROGRESS: CircleDashed,
  COMPLETED: CircleCheck,
  CANCELED: CircleX,
};

type ServiceStatusLabelProps = { status: ServiceStatus; className?: string };

export function ServiceStatusLabel({ status, className }: ServiceStatusLabelProps) {
  const { t } = useTranslation("transactions");
  const Icon = ICONS[status];

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {t(`statuses.${status}`)}
    </span>
  );
}
