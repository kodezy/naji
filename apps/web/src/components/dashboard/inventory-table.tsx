import type { InventoryItem } from "@naji/schemas";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";

const COLUMNS = ["Asset", "Quantity", "Average cost", "Total cost"];
const SKELETON_ROWS = ["a", "b", "c"];

export function InventoryTable({ items }: { items: InventoryItem[] | undefined }) {
  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <CardTitle className="text-sm font-medium">Inventory</CardTitle>
        <p className="text-xs text-muted-foreground">Current balance. It ignores the selected period.</p>
      </CardHeader>
      <CardContent className="px-4">
        <div className="overflow-x-auto rounded-lg border">
          <Table className="min-w-[560px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {COLUMNS.map((column, index) => (
                  <TableHead key={column} className={index > 0 ? "text-right" : undefined}>
                    {column}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {!items &&
                SKELETON_ROWS.map((id) => (
                  <TableRow key={id} className="hover:bg-transparent">
                    {COLUMNS.map((column) => (
                      <TableCell key={column}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              {items?.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={COLUMNS.length} className="h-24 text-center text-muted-foreground">
                    No stock for these filters
                  </TableCell>
                </TableRow>
              )}
              {items?.map((item) => (
                <TableRow key={item.assetId}>
                  <TableCell>
                    <span className="font-medium">{item.name}</span>{" "}
                    <span className="text-muted-foreground">{item.category}</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Quantity value={item.quantity} />
                  </TableCell>
                  <TableCell className="text-right">
                    {item.averageCost ? <Money value={item.averageCost} /> : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Money value={item.cost} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
