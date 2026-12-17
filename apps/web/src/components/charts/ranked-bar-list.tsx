import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import type { FilterSearch } from "@/shared/filters/search";

type RankedItem = {
  id: string;
  label: string;
  subtitle?: string;
  value: number;
  display: ReactNode;
  search: FilterSearch;
};

export function RankedBarList({ items, refreshing }: { items: RankedItem[]; refreshing?: boolean }) {
  const max = Math.max(...items.map((item) => Math.abs(item.value)), 0);

  return (
    <ul className="flex flex-col gap-1 data-[refreshing]:opacity-60" data-refreshing={refreshing || undefined}>
      {items.map((item) => (
        <li key={item.id}>
          <Link
            to="/transactions"
            search={item.search}
            disabled={refreshing}
            role={refreshing ? "link" : undefined}
            className="group flex flex-col gap-1 rounded-md px-2 py-1.5 hover:bg-muted/40 aria-disabled:hover:bg-transparent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span
                className="flex min-w-0 flex-col"
                title={item.subtitle ? `${item.label} · ${item.subtitle}` : item.label}
              >
                <span className="truncate font-medium">{item.label}</span>
                {item.subtitle && <span className="truncate text-xs text-muted-foreground">{item.subtitle}</span>}
              </span>
              <span className="shrink-0">{item.display}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted" aria-hidden>
              <div
                className="h-full rounded-full bg-muted-foreground transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${max === 0 ? 0 : (Math.abs(item.value) / max) * 100}%` }}
              />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
