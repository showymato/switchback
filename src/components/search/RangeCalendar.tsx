"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addDays,
  addMonths,
  daysInMonth,
  formatDay,
  formatMonth,
  startOfMonth,
  todayIst,
  weekdayMon,
  type DayKey,
} from "@/lib/dates";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

/**
 * Bespoke range calendar. Keyboard: arrows move a day/week, PageUp/PageDown a month,
 * Home/End the week, Enter/Space selects. Past days (IST) are disabled. Focus is
 * roving — one tab stop for the whole grid, as the ARIA grid pattern expects.
 */
export function RangeCalendar({
  start,
  end,
  onChange,
  months = 2,
  maxMonthsAhead = 12,
}: {
  start?: DayKey;
  end?: DayKey;
  onChange: (start: DayKey | undefined, end: DayKey | undefined) => void;
  months?: 1 | 2;
  maxMonthsAhead?: number;
}) {
  const today = useMemo(() => todayIst(), []);
  const firstMonth = startOfMonth(today);
  const lastMonth = addMonths(firstMonth, maxMonthsAhead);
  const [view, setView] = useState<DayKey>(startOfMonth(start ?? today));
  const [focusDay, setFocusDay] = useState<DayKey>(start ?? today);
  const [hover, setHover] = useState<DayKey | undefined>();
  const gridRef = useRef<HTMLDivElement>(null);
  const shouldFocus = useRef(false);

  const visibleMonths = Array.from({ length: months }, (_, i) => addMonths(view, i));
  const lastVisible = visibleMonths[visibleMonths.length - 1];

  useEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus();
  }, [focusDay, view]);

  function moveFocus(next: DayKey) {
    if (next < today) next = today;
    const nextMonth = startOfMonth(next);
    if (nextMonth > lastMonth) return;
    if (nextMonth < view) setView(nextMonth);
    else if (nextMonth > lastVisible) setView(addMonths(nextMonth, -(months - 1)));
    shouldFocus.current = true;
    setFocusDay(next);
  }

  function select(day: DayKey) {
    if (day < today) return;
    if (!start || (start && end) || day < start) {
      onChange(day, undefined);
    } else if (day === start) {
      // A same-day rental: pickup and return on one day (hours decide the length).
      onChange(day, day);
    } else {
      onChange(start, day);
    }
    setFocusDay(day);
  }

  function onKeyDown(e: React.KeyboardEvent, day: DayKey) {
    const map: Record<string, () => DayKey> = {
      ArrowLeft: () => addDays(day, -1),
      ArrowRight: () => addDays(day, 1),
      ArrowUp: () => addDays(day, -7),
      ArrowDown: () => addDays(day, 7),
      PageUp: () => addMonths(startOfMonth(day), -1).slice(0, 8) + day.slice(8),
      PageDown: () => addMonths(startOfMonth(day), 1).slice(0, 8) + day.slice(8),
      Home: () => addDays(day, -weekdayMon(day)),
      End: () => addDays(day, 6 - weekdayMon(day)),
    };
    const fn = map[e.key];
    if (!fn) return;
    e.preventDefault();
    let next = fn();
    // Clamp invalid dates like 31 Feb produced by PageUp/PageDown.
    const m = startOfMonth(next);
    const dim = daysInMonth(m);
    if (Number(next.slice(8)) > dim) next = `${next.slice(0, 8)}${String(dim).padStart(2, "0")}`;
    moveFocus(next);
  }

  const rangeEnd = end ?? (start && hover && hover >= start ? hover : undefined);

  return (
    <div ref={gridRef} className="select-none">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setView(addMonths(view, -1))}
          disabled={view <= firstMonth}
          className="inline-flex size-9 items-center justify-center rounded-full text-asphalt transition-colors hover:bg-ivory-deep disabled:pointer-events-none disabled:opacity-25"
          aria-label="Previous month"
        >
          <ChevronLeft className="size-4" />
        </button>
        <div className="flex flex-1 justify-around" aria-live="polite">
          {visibleMonths.map((m) => (
            <span key={m} className="font-heading text-[15px] text-asphalt">
              {formatMonth(m)}
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setView(addMonths(view, 1))}
          disabled={lastVisible >= lastMonth}
          className="inline-flex size-9 items-center justify-center rounded-full text-asphalt transition-colors hover:bg-ivory-deep disabled:pointer-events-none disabled:opacity-25"
          aria-label="Next month"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className={cn("grid gap-6", months === 2 && "sm:grid-cols-2")}>
        {visibleMonths.map((month, idx) => {
          const lead = weekdayMon(month);
          const dim = daysInMonth(month);
          const cells: (DayKey | null)[] = [
            ...Array.from({ length: lead }, () => null),
            ...Array.from({ length: dim }, (_, i) => `${month.slice(0, 8)}${String(i + 1).padStart(2, "0")}`),
          ];
          return (
            <div key={month} className={cn(idx === 1 && "hidden sm:block")}>
              <div role="grid" aria-label={formatMonth(month)} onMouseLeave={() => setHover(undefined)}>
                <div role="row" className="grid grid-cols-7">
                  {WEEKDAYS.map((w) => (
                    <span
                      role="columnheader"
                      key={w}
                      className="pb-2 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-olive-ink"
                    >
                      {w}
                    </span>
                  ))}
                </div>
                {Array.from({ length: Math.ceil(cells.length / 7) }, (_, r) => (
                  <div role="row" key={r} className="grid grid-cols-7">
                    {cells.slice(r * 7, r * 7 + 7).map((day, c) => {
                      if (!day) return <span role="gridcell" key={`e${c}`} />;
                      const disabled = day < today;
                      const isStart = day === start;
                      const isEnd = day === rangeEnd;
                      const inRange = Boolean(start && rangeEnd && day > start && day < rangeEnd);
                      const selected = isStart || isEnd;
                      return (
                        <span
                          role="gridcell"
                          key={day}
                          aria-selected={selected || inRange}
                          className={cn(
                            "relative flex h-10 items-center justify-center",
                            inRange && "bg-alpine/10",
                            isStart && rangeEnd && rangeEnd !== start && "bg-gradient-to-r from-transparent from-50% to-alpine/10 to-50%",
                            isEnd && start && rangeEnd !== start && "bg-gradient-to-l from-transparent from-50% to-alpine/10 to-50%"
                          )}
                        >
                          <button
                            type="button"
                            data-day={day}
                            tabIndex={day === focusDay ? 0 : -1}
                            disabled={disabled}
                            aria-label={`${formatDay(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${isStart ? ", pickup" : ""}${isEnd ? ", return" : ""}`}
                            aria-pressed={selected}
                            onClick={() => select(day)}
                            onKeyDown={(e) => onKeyDown(e, day)}
                            onMouseEnter={() => setHover(day)}
                            onFocus={() => setFocusDay(day)}
                            className={cn(
                              "relative z-10 inline-flex size-10 items-center justify-center rounded-full text-[14px] tabular transition-[background-color,color,transform] duration-150",
                              disabled && "cursor-not-allowed text-asphalt/25 line-through decoration-asphalt/20",
                              !disabled && !selected && "text-asphalt hover:bg-ivory-deep active:scale-95",
                              selected && "bg-alpine font-semibold text-ivory",
                              day === today && !selected && "font-semibold underline decoration-expedition decoration-2 underline-offset-4"
                            )}
                          >
                            {Number(day.slice(8))}
                          </button>
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
