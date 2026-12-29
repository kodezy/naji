import type { TFunction } from "i18next";
import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/shared/cn";
import { parseIsoDate, periodPresets, toIsoDate } from "@/shared/format/date";
import { useFormat } from "@/shared/i18n/use-format";

type Period = { from?: string; to?: string };

type DateRangePickerProps = {
  from?: string;
  to?: string;
  clearable?: boolean;
  className?: string;
  onChange: (period: Period) => void;
};

export function DateRangePicker({ from, to, clearable = false, className, onChange }: DateRangePickerProps) {
  const { t } = useTranslation("filters");
  const { date } = useFormat();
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
        <Button variant="outline" aria-label={t("periodAria")} className={cn("justify-start font-normal", className)}>
          <CalendarIcon />
          <span className="truncate">
            {rangeLabel(t, matched ? t(`period.${matched.id}`) : undefined, from, to, date)}
          </span>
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
              {t("allTime")}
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
              {t(`period.${preset.id}`)}
            </Button>
          ))}
          <Button
            variant={custom && !matched ? "secondary" : "ghost"}
            size="sm"
            className="justify-start"
            aria-expanded={custom}
            onClick={() => setCustom(true)}
          >
            {t("custom")}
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

function rangeLabel(
  t: TFunction<"filters">,
  presetLabel: string | undefined,
  from: string | undefined,
  to: string | undefined,
  date: (value: string) => string,
): string {
  if (presetLabel) {
    return presetLabel;
  }

  if (from && to) {
    return `${date(from)} – ${date(to)}`;
  }

  if (from) {
    return t("fromDate", { date: date(from) });
  }

  return to ? t("untilDate", { date: date(to) }) : t("allTime");
}
