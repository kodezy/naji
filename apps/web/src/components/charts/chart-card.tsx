import type { ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type LegendItem = { label: string; color: string };

type ChartCardProps = {
  title: string;
  legend?: LegendItem[];
  actions?: ReactNode;
  state: "loading" | "empty" | "ready";
  emptyText: string;
  children: ReactNode;
};

export function ChartCard({ title, legend, actions, state, emptyText, children }: ChartCardProps) {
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
        {actions && <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{actions}</div>}
      </CardHeader>
      <CardContent className="px-4">
        {state === "loading" && <Skeleton className="h-64 w-full" />}
        {state === "empty" && (
          <div className="flex h-64 animate-in items-center justify-center text-sm text-muted-foreground fade-in-0 duration-200">
            {emptyText}
          </div>
        )}
        {state === "ready" && <div className="animate-in fade-in-0 duration-200">{children}</div>}
      </CardContent>
    </Card>
  );
}
