"use client";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils/utils";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { CalendarIcon, X } from "lucide-react";
import * as React from "react";
import { type DateRange } from "react-day-picker";

export function DatePickerWithRange({
  date,
  setDate,
}: {
  date?: DateRange;
  setDate?: (date: DateRange | undefined) => void;
}) {
  const [months, setMonths] = React.useState(2);

  React.useEffect(() => {
    const media = window.matchMedia("(max-width: 640px)");
    const update = () => setMonths(media.matches ? 1 : 2);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const handleSelect = React.useCallback(
    (newDate: DateRange | undefined) => {
      setDate?.(newDate);
    },
    [setDate],
  );

  return (
    <div className="flex items-center gap-1">
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id="date"
            variant="outline"
            className={cn(
              "min-w-0 flex-1 justify-start text-left font-normal sm:w-75 sm:flex-none",
              !date && "text-muted-foreground",
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
            <span className="truncate">
              {date?.from ? (
                date.to ? (
                  <>
                    {format(date.from, "dd MMM yyyy", { locale: id })} -{" "}
                    {format(date.to, "dd MMM yyyy", { locale: id })}
                  </>
                ) : (
                  format(date.from, "dd MMM yyyy", { locale: id })
                )
              ) : (
                "Semua tanggal"
              )}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-auto max-w-[calc(100vw-2rem)] p-0"
          align="start"
        >
          <Calendar
            mode="range"
            defaultMonth={date?.from}
            selected={date}
            onSelect={handleSelect}
            numberOfMonths={months}
          />
        </PopoverContent>
      </Popover>
      {date ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0"
          aria-label="Hapus filter tanggal"
          onClick={() => setDate?.(undefined)}
        >
          <X className="h-4 w-4" />
        </Button>
      ) : null}
    </div>
  );
}
