import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type StatCardProps = { label: string; icon: LucideIcon; value: ReactNode; children?: ReactNode };

export function StatCard({ label, icon: Icon, value, children }: StatCardProps) {
  return (
    <Card className="h-full gap-1 py-4">
      <CardContent className="flex flex-col gap-1 px-4">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Icon className="size-3.5" aria-hidden />
          {label}
        </p>
        {value === undefined ? (
          <Skeleton className="h-7 w-28" />
        ) : (
          <p className="animate-in text-xl font-semibold fade-in-0 duration-200">{value}</p>
        )}
        {children}
      </CardContent>
    </Card>
  );
}

export function StatRow({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-3 *:h-auto *:grow *:basis-[calc(50%-0.375rem)] sm:*:basis-0">{children}</div>
  );
}
