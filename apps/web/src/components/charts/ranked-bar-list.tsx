import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import type { FilterSearch } from "@/shared/filters/search";

type RankedItem = { id: string; label: string; value: number; search: FilterSearch };

type RankedBarListProps = {
  items: RankedItem[];
  format: (item: RankedItem) => ReactNode;
};

export function RankedBarList({ items, format }: RankedBarListProps) {
  const max = Math.max(...items.map((item) => Math.abs(item.value)), 0);

  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            to="/transactions"
            search={item.search}
            className="group flex flex-col gap-1 rounded-md px-2 py-1.5 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">{item.label}</span>
              <span className="shrink-0">{format(item)}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted" aria-hidden>
              <div
                className="h-full rounded-full bg-muted-foreground"
                style={{ width: `${max === 0 ? 0 : (Math.abs(item.value) / max) * 100}%` }}
              />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
