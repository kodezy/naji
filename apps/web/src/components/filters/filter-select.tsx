import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/shared/cn";

const ALL = "__all__";

type FilterSelectProps = {
  label: string;
  allLabel: string;
  value: string | undefined;
  options: { id: string; name: string }[];
  disabled?: boolean;
  className?: string;
  onChange: (value: string | undefined) => void;
};

export function FilterSelect({ label, allLabel, value, options, disabled, className, onChange }: FilterSelectProps) {
  return (
    <Select
      value={value ?? ALL}
      disabled={disabled}
      onValueChange={(next) => onChange(next === ALL ? undefined : next)}
    >
      <SelectTrigger aria-label={label} className={cn("w-full md:w-40", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map(({ id, name }) => (
          <SelectItem key={id} value={id}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
