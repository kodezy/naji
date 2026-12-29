import { Plus } from "lucide-react";
import { type ReactNode, useId } from "react";

import { Button } from "@/components/ui/button";

type CatalogSectionProps = {
  title: string;
  newLabel: string;
  canCreate: boolean;
  onNew: () => void;
  children: ReactNode;
};

export function CatalogSection({ title, newLabel, canCreate, onNew, children }: CatalogSectionProps) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h2 id={headingId} className="text-sm font-medium">
          {title}
        </h2>
        {canCreate && (
          <Button type="button" variant="outline" size="sm" onClick={onNew}>
            <Plus />
            {newLabel}
          </Button>
        )}
      </div>
      {children}
    </section>
  );
}
