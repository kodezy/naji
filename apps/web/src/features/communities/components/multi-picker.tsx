import { X } from "lucide-react";
import type { ReactNode } from "react";

import { FilterSelect } from "@/components/filters/filter-select";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";

type PickerOption = { id: string; name: string; icon?: ReactNode };

type MultiPickerProps = {
  label: string;
  noneLabel: string;
  searchLabel: string;
  clearLabel: string;
  summary?: string;
  empty?: ReactNode;
  removeLabel: (name: string) => string;
  options: PickerOption[];
  value: string[];
  onChange: (ids: string[]) => void;
};

export function MultiPicker({
  label,
  noneLabel,
  searchLabel,
  clearLabel,
  summary,
  empty,
  removeLabel,
  options,
  value,
  onChange,
}: MultiPickerProps) {
  const selected = options.filter(({ id }) => value.includes(id));

  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      {empty ?? (
        <FilterSelect
          label={label}
          allLabel={noneLabel}
          searchPlaceholder={searchLabel}
          clearLabel={clearLabel}
          values={value}
          summary={summary}
          options={options.map(({ id, name }) => ({ id, name }))}
          limit={Number.POSITIVE_INFINITY}
          onChange={onChange}
        />
      )}
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {selected.map(({ id, name, icon }) => (
            <li key={id} className="max-w-full">
              <Badge variant="outline" className="h-6 max-w-full gap-1 pr-1">
                {icon}
                <span className="truncate">{name}</span>
                <button
                  type="button"
                  aria-label={removeLabel(name)}
                  className="rounded-sm p-0.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => onChange(value.filter((other) => other !== id))}
                >
                  <X className="size-3" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
