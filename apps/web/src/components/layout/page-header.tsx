import { Link, type LinkProps } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";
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
  const [isScrolled, setIsScrolled] = useState(false);
  const heading = parent?.label ?? (typeof title === "string" ? title : undefined);
  const Icon = NAV_ITEMS.find((item) => t(item.labelKey) === heading)?.icon;

  useEffect(() => {
    const updateScrollState = () => setIsScrolled(window.scrollY > 0);

    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, []);

  return (
    <header
      data-scrolled={isScrolled}
      className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-4 transition-colors duration-150 motion-reduce:transition-none md:px-6 data-[scrolled=true]:border-input"
    >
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
