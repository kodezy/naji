import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import type { FilterSearch } from "@/shared/filters/search";
import { ARRIVAL_EASE } from "@/shared/motion/ease";

type RankedItem = {
  id: string;
  label: string;
  subtitle?: string;
  value: number;
  display: ReactNode;
  search: FilterSearch;
};

export function RankedBarList({ items }: { items: RankedItem[] }) {
  const reduceMotion = useReducedMotion();
  const max = Math.max(...items.map((item) => Math.abs(item.value)), 0);

  return (
    <ul className="flex flex-col gap-1">
      <AnimatePresence initial={false} mode="popLayout">
        {items.map((item) => (
          <motion.li
            key={item.id}
            layout="position"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: ARRIVAL_EASE }}
          >
            <Link
              to="/transactions"
              search={item.search}
              className="group flex flex-col gap-1 rounded-md px-2 py-1.5 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                <motion.div
                  className="h-full rounded-full bg-muted-foreground"
                  initial={{ width: 0 }}
                  animate={{ width: `${max === 0 ? 0 : (Math.abs(item.value) / max) * 100}%` }}
                  transition={{ duration: reduceMotion ? 0 : 0.7, ease: ARRIVAL_EASE }}
                />
              </div>
            </Link>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
