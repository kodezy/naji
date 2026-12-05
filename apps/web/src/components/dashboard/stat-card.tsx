import type { ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type StatCardProps = { label: string; value: ReactNode };

export function StatCard({ label, value }: StatCardProps) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="flex flex-col gap-1 px-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        {value ? <p className="text-xl font-semibold">{value}</p> : <Skeleton className="h-7 w-28" />}
      </CardContent>
    </Card>
  );
}
