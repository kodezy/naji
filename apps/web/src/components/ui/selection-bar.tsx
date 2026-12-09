import { Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";

type SelectionBarProps = { count: number; noun: string; onDelete: () => void; onClear: () => void };

export function SelectionBar({ count, noun, onDelete, onClear }: SelectionBarProps) {
  return (
    <div role="toolbar" aria-label={`Selected ${noun}s`} className="flex min-h-9 flex-wrap items-center gap-2">
      <p aria-live="polite" className="tabular text-sm font-medium">
        {count} selected
      </p>
      <Button variant="outline" onClick={onClear}>
        <X />
        Clear selection
      </Button>
      <Button variant="outline" className="text-destructive hover:text-destructive" onClick={onDelete}>
        <Trash2 />
        Delete {count === 1 ? noun : `${noun}s`}
      </Button>
    </div>
  );
}
