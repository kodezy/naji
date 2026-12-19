import { motion } from "motion/react";
import { useId } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ARRIVAL_EASE } from "@/shared/motion/ease";

type SegmentedToggleProps<T extends string> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
};

export function SegmentedToggle<T extends string>({ label, value, options, onChange }: SegmentedToggleProps<T>) {
  const indicatorId = useId();

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        const selected = options.find((option) => option.value === next);

        if (selected) {
          onChange(selected.value);
        }
      }}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="group/segment relative data-[state=on]:bg-transparent"
        >
          {option.value === value && (
            <motion.span
              layoutId={indicatorId}
              className="absolute inset-0 bg-accent group-first/segment:rounded-l-md group-last/segment:rounded-r-md"
              transition={{ duration: 0.2, ease: ARRIVAL_EASE }}
              aria-hidden
            />
          )}
          <span className="relative">{option.label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
