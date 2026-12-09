import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import type { ComponentProps } from "react";

import { TableHead } from "@/components/ui/table";
import type { SortOrder } from "@/hooks/use-table-sort";
import { cn } from "@/shared/cn";

type SortableHeadProps = Omit<ComponentProps<typeof TableHead>, "onClick"> & {
  label: string;
  order: SortOrder | undefined;
  align?: "left" | "right";
  onSort: () => void;
};

export function SortableHead({ label, order, align = "left", onSort, className, ...props }: SortableHeadProps) {
  const Icon = order === "asc" ? ArrowUp : order === "desc" ? ArrowDown : ChevronsUpDown;

  return (
    <TableHead
      aria-sort={order === "asc" ? "ascending" : order === "desc" ? "descending" : "none"}
      className={cn(align === "right" && "text-right", className)}
      {...props}
    >
      <button
        type="button"
        onClick={onSort}
        className={cn(
          "group inline-flex h-7 max-w-full items-center gap-1 rounded-sm font-medium transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          align === "right" && "flex-row-reverse",
          order && "text-foreground",
        )}
      >
        <span className="truncate">{label}</span>
        <Icon
          aria-hidden
          className={cn(
            "size-3.5 shrink-0",
            !order && "opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60",
          )}
        />
      </button>
    </TableHead>
  );
}
