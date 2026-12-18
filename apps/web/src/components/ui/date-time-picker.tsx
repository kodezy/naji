import { CalendarIcon } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { parseIsoDate, toIsoDate } from "@/shared/format/date";
import { useFormat } from "@/shared/i18n/use-format";

type DateTimePickerProps = {
  id?: string;
  value: string;
  invalid?: boolean;
  triggerRef?: React.Ref<HTMLButtonElement>;
  onChange: (value: string) => void;
};

export function DateTimePicker({ id, value, invalid, triggerRef, onChange }: DateTimePickerProps) {
  const { t } = useTranslation();
  const { dateTime } = useFormat();
  const timeId = useId();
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
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          ref={triggerRef}
          type="button"
          variant="outline"
          aria-invalid={invalid}
          className="w-full justify-start font-normal"
        >
          <CalendarIcon />
          <span className="tabular">{day ? dateTime(`${day}T${time}`) : t("chooseDateTime")}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(next) => next && commit(toIsoDate(next), time)}
        />
        <div className="flex items-center justify-between gap-3 border-t p-3">
          <Label htmlFor={timeId}>{t("time")}</Label>
          <Input
            id={timeId}
            type="time"
            step={60}
            value={time}
            className="w-36 tabular"
            onChange={(event) => commit(day || toIsoDate(new Date()), event.target.value)}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
