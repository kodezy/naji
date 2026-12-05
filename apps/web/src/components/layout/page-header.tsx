import type { ReactNode } from "react";

import { SidebarTrigger } from "@/components/ui/sidebar";

type PageHeaderProps = {
  title: string;
  action?: ReactNode;
};

export function PageHeader({ title, action }: PageHeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4 md:px-6">
      <SidebarTrigger className="-ml-2" />
      <h1 className="text-lg font-semibold">{title}</h1>
      {action && <div className="ml-auto">{action}</div>}
    </header>
  );
}
