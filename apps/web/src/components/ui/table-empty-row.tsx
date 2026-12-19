import type { CSSProperties, ReactNode } from "react";

import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/shared/cn";

type TableEmptyRowProps = { colSpan: number; className?: string; style?: CSSProperties; children: ReactNode };

export function TableEmptyRow({ colSpan, className, style, children }: TableEmptyRowProps) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className={cn("p-0", className)} style={style}>
        <div className="sticky left-0 h-full w-[100cqw]">{children}</div>
      </TableCell>
    </TableRow>
  );
}
