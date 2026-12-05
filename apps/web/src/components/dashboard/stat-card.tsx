import type { ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/shared/cn";
import { formatDelta } from "@/shared/format/delta";

const TONES = { profit: "text-profit", loss: "text-loss", neutral: "text-muted-foreground" } as const;

type StatCardProps = {
  label: string;
  value: ReactNode;
  current: string | undefined;
  previous: string | undefined;
  toned?: boolean;
};

export function StatCard({ label, value, current, previous, toned = false }: StatCardProps) {
  const delta = current !== undefined && previous !== undefined ? formatDelta(current, previous) : undefined;

  return (
    <Card className="gap-1 py-4">
      <CardContent className="flex flex-col gap-1 px-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        {delta ? (
          <>
            <p className="text-xl font-semibold">{value}</p>
            <p className="text-xs text-muted-foreground">
              <span className={cn("tabular", toned ? TONES[delta.tone] : "text-foreground")}>{delta.text}</span> vs
              previous period
            </p>
          </>
        ) : (
          <>
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-4 w-32" />
          </>
        )}
      </CardContent>
    </Card>
  );
}
