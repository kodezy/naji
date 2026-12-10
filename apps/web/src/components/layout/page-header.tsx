import { Link, type LinkProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { NAV_ITEMS } from "@/components/layout/nav-items";
import { SidebarTrigger } from "@/components/ui/sidebar";

type PageHeaderProps = {
  title: ReactNode;
  parent?: { label: string; to: LinkProps["to"] };
  action?: ReactNode;
};

export function PageHeader({ title, parent, action }: PageHeaderProps) {
  const { t } = useTranslation("layout");
  const heading = parent?.label ?? (typeof title === "string" ? title : undefined);
  const Icon = NAV_ITEMS.find((item) => t(item.labelKey) === heading)?.icon;

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4 md:px-6">
      <SidebarTrigger className="-ml-2" />
      {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
      {parent && (
        <>
          <Link
            to={parent.to}
            className="shrink-0 rounded-sm text-lg text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {parent.label}
          </Link>
          <span aria-hidden className="text-lg text-muted-foreground">
            /
          </span>
        </>
      )}
      {typeof title === "string" ? <h1 className="truncate text-lg font-semibold">{title}</h1> : title}
      {action && <div className="ml-auto shrink-0">{action}</div>}
    </header>
  );
}
