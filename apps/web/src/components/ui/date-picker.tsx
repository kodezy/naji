import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { parseIsoDate, toIsoDate } from "@/shared/format/date";
import { useFormat } from "@/shared/i18n/use-format";

type DatePickerProps = {
  id?: string;
  value: string;
  invalid?: boolean;
  triggerRef?: React.Ref<HTMLButtonElement>;
  onChange: (value: string) => void;
};

export function DatePicker({ id, value, invalid, triggerRef, onChange }: DatePickerProps) {
  const { t } = useTranslation();
  const { date } = useFormat();
  const [open, setOpen] = useState(false);
  const day = value.slice(0, 10);
  const time = value.length >= 16 ? value.slice(11, 16) : "00:00";
  const selected = day ? parseIsoDate(day) : undefined;

  function commit(nextDay: string, nextTime: string) {
    if (nextDay && /^\d{2}:\d{2}$/.test(nextTime)) {
      onChange(`${nextDay}T${nextTime}`);
    }
  }

  return (
    <div className="flex gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            ref={triggerRef}
            type="button"
            variant="outline"
            aria-invalid={invalid}
            className="min-w-0 flex-1 justify-start font-normal"
          >
            <CalendarIcon />
            <span className="tabular">{day ? date(day) : "Choose a date"}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="single"
            selected={selected}
            defaultMonth={selected}
            onSelect={(next) => {
              if (next) {
                commit(toIsoDate(next), time);
                setOpen(false);
              }
            }}
          />
        </PopoverContent>
      </Popover>
      <Input
        type="time"
        step={60}
        aria-label={t("time")}
        aria-invalid={invalid}
        value={time}
        className="w-28 shrink-0 tabular"
        onChange={(event) => commit(day || toIsoDate(new Date()), event.target.value)}
      />
    </div>
  );
}
