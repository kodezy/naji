import { Table2 } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/shared/cn";

type LegendItem = { label: string; color: string };

export type ChartTable = { columns: string[]; rows: ReactNode[][] };

type ChartCardProps = {
  title: string;
  legend?: LegendItem[];
  actions?: ReactNode;
  table: ChartTable;
  state: "loading" | "empty" | "ready";
  emptyText?: string;
  children: ReactNode;
};

export function ChartCard({ title, legend, actions, table, state, emptyText, children }: ChartCardProps) {
  const [showTable, setShowTable] = useState(false);

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {legend && legend.length > 1 && (
          <ul className="flex items-center gap-3 text-xs text-muted-foreground">
            {legend.map((item) => (
              <li key={item.label} className="flex items-center gap-1.5">
                <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: item.color }} aria-hidden />
                {item.label}
              </li>
            ))}
          </ul>
        )}
        <div className="ml-auto flex items-center gap-2">
          {actions}
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={showTable}
            disabled={state !== "ready"}
            onClick={() => setShowTable((current) => !current)}
          >
            <Table2 />
            {showTable ? "View as chart" : "View as table"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="px-4">
        {state === "loading" && <Skeleton className="h-64 w-full" />}
        {state === "empty" && (
          <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
            {emptyText ?? "No activity in this period"}
          </div>
        )}
        {state === "ready" && (showTable ? <DataTable table={table} /> : children)}
      </CardContent>
    </Card>
  );
}

function DataTable({ table }: { table: ChartTable }) {
  return (
    <div className="h-64 overflow-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {table.columns.map((column, index) => (
              <TableHead key={column} className={cn(index > 0 && "text-right")}>
                {column}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {table.rows.map((row) => (
            <TableRow key={String(row[0])}>
              {row.map((cell, index) => (
                <TableCell key={table.columns[index]} className={cn(index > 0 && "text-right")}>
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
