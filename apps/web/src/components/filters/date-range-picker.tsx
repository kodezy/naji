import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import type { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDate, parseIsoDate, periodPresets, toIsoDate } from "@/shared/format/date";

type Period = { from?: string; to?: string };

type DateRangePickerProps = {
  from?: string;
  to?: string;
  clearable?: boolean;
  onChange: (period: Period) => void;
};

export function DateRangePicker({ from, to, clearable = false, onChange }: DateRangePickerProps) {
  const presets = periodPresets(new Date());
  const matched = presets.find((preset) => preset.from === from && preset.to === to);
  const isAllTime = from === undefined && to === undefined;
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(!matched && !isAllTime);
  const [anchor, setAnchor] = useState<Date>();
  const committed: DateRange | undefined = from
    ? { from: parseIsoDate(from), to: to ? parseIsoDate(to) : undefined }
    : undefined;
  const selected: DateRange | undefined = anchor ? { from: anchor, to: undefined } : committed;

  function choose(period: Period) {
    onChange(period);
    setOpen(false);
  }

  function pickDay(day: Date) {
    if (!anchor) {
      setAnchor(day);

      return;
    }

    const [start, end] = day < anchor ? [day, anchor] : [anchor, day];

    setAnchor(undefined);
    choose({ from: toIsoDate(start), to: toIsoDate(end) });
  }

  function toggle(next: boolean) {
    setOpen(next);
    setAnchor(undefined);
  }

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger asChild>
        <Button variant="outline" aria-label="Period" className="justify-start font-normal">
          <CalendarIcon />
          {label(matched?.label, from, to)}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-auto max-w-[calc(100vw-1rem)] flex-col p-0 md:flex-row">
        <div className="flex flex-row flex-wrap gap-1 border-b p-2 md:w-40 md:flex-col md:border-r md:border-b-0">
          {clearable && (
            <Button
              variant={isAllTime && !custom ? "secondary" : "ghost"}
              size="sm"
              className="justify-start"
              onClick={() => choose({})}
            >
              All time
            </Button>
          )}
          {presets.map((preset) => (
            <Button
              key={preset.id}
              variant={matched?.id === preset.id ? "secondary" : "ghost"}
              size="sm"
              className="justify-start"
              onClick={() => choose({ from: preset.from, to: preset.to })}
            >
              {preset.label}
            </Button>
          ))}
          <Button
            variant={custom && !matched ? "secondary" : "ghost"}
            size="sm"
            className="justify-start"
            aria-expanded={custom}
            onClick={() => setCustom(true)}
          >
            Custom
          </Button>
        </div>
        {custom && (
          <Calendar
            mode="range"
            numberOfMonths={1}
            selected={selected}
            onDayClick={pickDay}
            defaultMonth={selected?.from}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}

function label(presetLabel: string | undefined, from?: string, to?: string): string {
  if (presetLabel) {
    return presetLabel;
  }

  if (from && to) {
    return `${formatDate(from)} – ${formatDate(to)}`;
  }

  if (from) {
    return `From ${formatDate(from)}`;
  }

  return to ? `Until ${formatDate(to)}` : "All time";
}
