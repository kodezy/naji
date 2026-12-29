import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";

type TableSkeletonProps = {
  rows: number;
  columns: readonly { key: string; className?: string }[];
};

export function TableSkeleton({ rows, columns }: TableSkeletonProps) {
  return Array.from({ length: rows }, (_, row) => `skeleton-${row}`).map((id) => (
    <TableRow key={id} data-slot="skeleton-row" className="hover:bg-transparent">
      {columns.map(({ key, className }) => (
        <TableCell key={key} className={className}>
          <Skeleton className="h-4 w-full" />
        </TableCell>
      ))}
    </TableRow>
  ));
}
