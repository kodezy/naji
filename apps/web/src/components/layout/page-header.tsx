import type { ReactNode } from "react";

import { NAV_ITEMS } from "@/components/layout/nav-items";
import { SidebarTrigger } from "@/components/ui/sidebar";

type PageHeaderProps = {
  title: string;
  action?: ReactNode;
};

export function PageHeader({ title, action }: PageHeaderProps) {
  const Icon = NAV_ITEMS.find((item) => item.label === title)?.icon;

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4 md:px-6">
      <SidebarTrigger className="-ml-2" />
      {Icon && <Icon className="size-4 text-muted-foreground" aria-hidden />}
      <h1 className="text-lg font-semibold">{title}</h1>
      {action && <div className="ml-auto">{action}</div>}
    </header>
  );
}
