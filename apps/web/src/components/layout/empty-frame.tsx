import type { ReactNode } from "react";

import { cn } from "@/shared/cn";

type EmptyFrameProps = {
  icon: ReactNode;
  title: string;
  description: string;
  action: ReactNode;
  dashed?: boolean;
};

export function EmptyFrame({ icon, title, description, action, dashed = false }: EmptyFrameProps) {
  return (
    <div
      className={cn(
        "flex h-full flex-col items-center justify-center gap-3 px-4 py-8 text-center whitespace-normal",
        dashed && "rounded-lg border border-dashed py-12",
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-xl border bg-muted/40 text-muted-foreground [&_svg]:size-5">
        {icon}
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}
